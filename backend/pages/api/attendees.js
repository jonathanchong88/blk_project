const supabase = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
export default async function handler(req, res) {

    if (req.method === 'GET') {
        const { event_id } = req.query;
        if (!event_id) return res.status(400).json({ message: 'Event ID required' });

        try {
            let { data, error } = await supabase
                .from('event_attendees')
                .select('user_id, guest_count, registration_status, users(id, username, name, avatar_url)')
                .eq('event_id', event_id);

            if (error) {
                const fallback = await supabase
                    .from('event_attendees')
                    .select('user_id, users(id, username, name, avatar_url)')
                    .eq('event_id', event_id);
                data = fallback.data;
                error = fallback.error;
            }

            if (error) throw error;
            
            // Flatten the structure to return a list of users with guest_count & registration_status
            const attendees = (data || [])
                .filter(item => item.users)
                .map(item => ({
                    ...item.users,
                    guest_count: Math.max(0, Number(item.guest_count) || 0),
                    registration_status: item.registration_status || 'confirmed'
                }));
            res.json(attendees);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'POST') {
        const user = await authenticateToken(req);
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        const { event_id, guest_count = 0 } = req.body || {};
        const clampedGuests = Math.min(5, Math.max(0, parseInt(guest_count, 10) || 0));

        try {
            const { data: existing } = await supabase
                .from('event_attendees')
                .select('*')
                .eq('user_id', user.id)
                .eq('event_id', event_id)
                .single();

            if (existing) {
                await supabase.from('event_attendees').delete().eq('user_id', user.id).eq('event_id', event_id);
                res.json({ attending: false, guest_count: 0, registration_status: null });
            } else {
                let registrationStatus = 'confirmed';

                try {
                    const { data: eventRow } = await supabase
                        .from('events')
                        .select('max_capacity')
                        .eq('id', event_id)
                        .single();

                    const maxCap = eventRow?.max_capacity != null ? Number(eventRow.max_capacity) : null;
                    if (maxCap && Number.isFinite(maxCap) && maxCap > 0) {
                        const { data: currentRows } = await supabase
                            .from('event_attendees')
                            .select('guest_count, registration_status')
                            .eq('event_id', event_id);

                        const confirmedHeadcount = (currentRows || [])
                            .filter(r => r.registration_status !== 'waitlisted')
                            .reduce((sum, r) => sum + 1 + Math.max(0, Number(r.guest_count) || 0), 0);

                        if (confirmedHeadcount + 1 + clampedGuests > maxCap) {
                            registrationStatus = 'waitlisted';
                        }
                    }
                } catch (capErr) {
                    // Graceful fallback if capacity columns are not yet migrated
                    registrationStatus = 'confirmed';
                }

                const { error: insertError } = await supabase
                    .from('event_attendees')
                    .insert([{
                        user_id: user.id,
                        event_id,
                        guest_count: clampedGuests,
                        registration_status: registrationStatus
                    }]);

                if (insertError) {
                    // Fallback insert without new columns if not yet migrated
                    const { error: fallbackInsertErr } = await supabase
                        .from('event_attendees')
                        .insert([{ user_id: user.id, event_id }]);
                    if (fallbackInsertErr) throw fallbackInsertErr;
                    return res.json({ attending: true, guest_count: 0, registration_status: 'confirmed' });
                }

                res.json({
                    attending: true,
                    guest_count: clampedGuests,
                    registration_status: registrationStatus
                });
            }
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        res.status(405).json({ message: 'Method not allowed' });
    }
}