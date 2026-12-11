const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');
export default async function handler(req, res) {

    const user = await authenticateToken(req);

    const { id } = req.query;

    if (req.method === 'GET') {
        try {
            let { data, error } = await supabase
                .from('events')
                .select('*, event_likes(count), event_attendees(user_id, checked_in, guest_count, registration_status)')
                .eq('id', id)
                .single();

            if (error) {
                const fallback1 = await supabase
                    .from('events')
                    .select('*, event_likes(count), event_attendees(user_id, checked_in)')
                    .eq('id', id)
                    .single();
                data = fallback1.data;
                error = fallback1.error;
            }

            if (error) {
                console.error('Database query error in events/[id].js:', error);
                return res.status(500).json({ error: error.message, details: error.details });
            }
            if (!data) return res.status(404).json({ message: 'Event not found' });
            
            let likesCount = 0;
            if (Array.isArray(data.event_likes)) {
                likesCount = data.event_likes[0]?.count || 0;
            } else if (data.event_likes && typeof data.event_likes === 'object') {
                likesCount = data.event_likes.count || 0;
            }

            const attendeesList = Array.isArray(data.event_attendees) ? data.event_attendees : [];
            const confirmedList = attendeesList.filter(a => a.registration_status !== 'waitlisted');
            const registeredHeadcount = confirmedList.reduce(
                (sum, a) => sum + 1 + Math.max(0, Number(a.guest_count) || 0),
                0
            );

            const parsedCap = data.max_capacity != null ? Number(data.max_capacity) : null;
            const maxCapacity = parsedCap && Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : null;
            const remainingSeats = maxCapacity !== null ? Math.max(0, maxCapacity - registeredHeadcount) : null;
            const isFull = maxCapacity !== null ? remainingSeats <= 0 : false;

            const myAttendance = user
                ? attendeesList.find(a => String(a.user_id) === String(user.id))
                : null;

            const { event_attendees, ...rest } = data;
            const eventWithCount = {
                ...rest,
                max_capacity: maxCapacity,
                likes_count: likesCount,
                attendees_count: confirmedList.length,
                registered_headcount: registeredHeadcount,
                remaining_seats: remainingSeats,
                is_full: isFull,
                is_attending: Boolean(myAttendance),
                checked_in: Boolean(myAttendance?.checked_in),
                guest_count: myAttendance ? Math.max(0, Number(myAttendance.guest_count) || 0) : 0,
                registration_status: myAttendance ? (myAttendance.registration_status || 'confirmed') : null
            };
            res.json(eventWithCount);
        } catch (err) {
            console.error('Unhandled error in individual event GET:', err);
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'PUT') {
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        try {
            const { data: userData, error: userError } = await supabase
                .from('users')
                .select('role')
                .eq('id', user.id)
                .single();

            if (userError || !['admin', 'editor', 'developer'].includes(userData.role)) {
                return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
            }
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }

        const { title, date, end_date, description, location, image_url, max_capacity } = req.body;
        const parsedCap = max_capacity !== undefined && max_capacity !== null && max_capacity !== ''
            ? parseInt(max_capacity, 10)
            : null;
        const normalizedCapacity = parsedCap && Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : null;

        try {
            const baseUpdate = { title, date, end_date: end_date || null, description, location, image_url };
            let { data, error } = await supabase
                .from('events')
                .update({ ...baseUpdate, max_capacity: normalizedCapacity })
                .eq('id', id)
                .select();

            if (error) {
                const fallback = await supabase
                    .from('events')
                    .update(baseUpdate)
                    .eq('id', id)
                    .select();
                data = fallback.data;
                error = fallback.error;
            }

            if (error) throw error;
            res.json(data[0]);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'DELETE') {
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        try {
            const { data: userData, error: userError } = await supabase
                .from('users')
                .select('role')
                .eq('id', user.id)
                .single();

            if (userError || !['admin', 'editor', 'developer'].includes(userData.role)) {
                return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
            }
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }

        try {
            const { error } = await supabase
                .from('events')
                .delete()
                .eq('id', id)
                .eq('user_id', user.id);

            if (error) throw error;
            res.status(204).end();
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        res.status(405).json({ message: 'Method not allowed' });
    }
}