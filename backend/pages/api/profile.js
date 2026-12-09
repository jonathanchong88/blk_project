const supabase = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
export default async function handler(req, res) {

    const user = await authenticateToken(req);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    if (req.method === 'GET') {
        try {
            const { data, error } = await supabase
                .from('users')
                .select('id, username, name, age, address, phone, avatar_url, role, is_active')
                .eq('id', user.id)
                .single();

            if (error && error.code !== 'PGRST116') { // PGRST116 means no rows found
                throw error;
            }

            if (!data) return res.status(404).json({ message: 'Profile not found' });

            const profilePayload = {
                ...data,
                email: user.email || data.username || null,
            };

            if (req.query?.include === 'activity') {
                const { data: attendeeRows, error: attErr } = await supabase
                    .from('event_attendees')
                    .select('event_id, checked_in')
                    .eq('user_id', user.id);

                if (attErr) throw attErr;

                const rows = Array.isArray(attendeeRows) ? attendeeRows : [];
                const eventIds = [...new Set(rows.map((r) => r.event_id).filter(Boolean))];
                let eventsById = new Map();

                if (eventIds.length > 0) {
                    const { data: eventsData, error: eventsErr } = await supabase
                        .from('events')
                        .select('id, title, date, end_date, location, image_url')
                        .in('id', eventIds);

                    if (eventsErr) throw eventsErr;
                    eventsById = new Map((eventsData || []).map((ev) => [String(ev.id), ev]));
                }

                const todayStart = new Date();
                todayStart.setHours(0, 0, 0, 0);

                const upcoming_rsvps = [];
                const attendance_history = [];

                for (const row of rows) {
                    const ev = eventsById.get(String(row.event_id));
                    if (!ev) continue;
                    const eventDate = new Date(ev.date);
                    const item = {
                        ...ev,
                        event_id: row.event_id,
                        checked_in: Boolean(row.checked_in),
                    };
                    if (eventDate >= todayStart) {
                        upcoming_rsvps.push(item);
                    }
                    if (item.checked_in || eventDate < todayStart) {
                        attendance_history.push(item);
                    }
                }

                upcoming_rsvps.sort((a, b) => new Date(a.date) - new Date(b.date));
                attendance_history.sort((a, b) => new Date(b.date) - new Date(a.date));

                profilePayload.upcoming_rsvps = upcoming_rsvps;
                profilePayload.attendance_history = attendance_history;
            }

            res.json(profilePayload);
        } catch (err) {
            console.error('Profile GET error:', err);
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'PUT') {
        const { name, age, address, phone, avatar_url, role } = req.body;
        try {
            const updates = { name, age, address, phone, avatar_url };
            if (role !== undefined) {
                const { data: caller } = await supabase
                    .from('users')
                    .select('role')
                    .eq('id', user.id)
                    .single();
                if (caller && ['admin', 'developer'].includes(caller.role)) {
                    updates.role = role;
                }
            }

            const { data, error } = await supabase
                .from('users')
                .update(updates)
                .eq('id', user.id)
                .select();

            if (error) throw error;
            res.json(data[0]);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        res.status(405).json({ message: 'Method not allowed' });
    }
}