const supabase = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const webpush = require('web-push');

webpush.setVapidDetails(
    'mailto:demo@example.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
);

function computeEventMetrics(event, user) {
    let likesCount = 0;
    if (Array.isArray(event.event_likes)) {
        likesCount = event.event_likes[0]?.count || 0;
    } else if (event.event_likes && typeof event.event_likes === 'object') {
        likesCount = event.event_likes.count || 0;
    }

    const attendeesList = Array.isArray(event.event_attendees) ? event.event_attendees : [];
    const confirmedList = attendeesList.filter(a => a.registration_status !== 'waitlisted');
    const registeredHeadcount = confirmedList.reduce(
        (sum, a) => sum + 1 + Math.max(0, Number(a.guest_count) || 0),
        0
    );

    const parsedCap = event.max_capacity != null ? Number(event.max_capacity) : null;
    const maxCapacity = parsedCap && Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : null;
    const remainingSeats = maxCapacity !== null ? Math.max(0, maxCapacity - registeredHeadcount) : null;
    const isFull = maxCapacity !== null ? remainingSeats <= 0 : false;

    const myAttendance = user
        ? attendeesList.find(a => String(a.user_id) === String(user.id))
        : null;

    const { event_attendees, ...rest } = event;
    return {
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
}

export default async function handler(req, res) {

    const user = await authenticateToken(req);

    if (req.method === 'GET') {
        try {
            // Fetch all events, ordered by date, with likes count and attendee status
            let { data, error } = await supabase
                .from('events')
                .select('*, event_likes(count), event_attendees(user_id, checked_in, guest_count, registration_status)')
                .order('date', { ascending: true });

            if (error) {
                // Graceful fallback if guest_count / registration_status columns are not yet migrated
                const fallback = await supabase
                    .from('events')
                    .select('*, event_likes(count), event_attendees(user_id, checked_in)')
                    .order('date', { ascending: true });
                data = fallback.data;
                error = fallback.error;
            }

            if (error) {
                console.error('Database query error in events.js:', error);
                return res.status(500).json({ error: error.message, details: error.details });
            }

            const eventsWithCounts = (data || []).map(event => computeEventMetrics(event, user));
            res.json(eventsWithCounts);
        } catch (err) {
            console.error('Unhandled error in events GET:', err);
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'POST') {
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
        if (!title || !date) {
            return res.status(400).json({ message: 'Title and Date are required' });
        }

        const parsedCap = max_capacity !== undefined && max_capacity !== null && max_capacity !== ''
            ? parseInt(max_capacity, 10)
            : null;
        const normalizedCapacity = parsedCap && Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : null;

        try {
            const basePayload = {
                title,
                date,
                end_date: end_date || null,
                description,
                location,
                image_url,
                user_id: user.id
            };

            let { data, error } = await supabase
                .from('events')
                .insert([{ ...basePayload, max_capacity: normalizedCapacity }])
                .select();

            if (error) {
                const fallback = await supabase
                    .from('events')
                    .insert([basePayload])
                    .select();
                data = fallback.data;
                error = fallback.error;
            }

            if (error) throw error;
            const newEvent = data[0];

            try {
                const { data: subscriptions } = await supabase
                    .from('push_subscriptions')
                    .select('*');

                if (subscriptions && subscriptions.length > 0) {
                    const payload = JSON.stringify({
                        title: `New Event: ${newEvent.title}`,
                        body: newEvent.description || 'A new event was just created.',
                        url: `${process.env.VITE_FRONTEND_URL || 'http://localhost:3000'}/events/${newEvent.id}`
                    });

                    await Promise.all(subscriptions.map(sub =>
                        webpush.sendNotification(sub.subscription, payload).catch(err => {
                            if (err.statusCode === 410) {
                                supabase.from('push_subscriptions').delete().eq('id', sub.id).then();
                            }
                        })
                    ));
                }
            } catch (pushErr) {
                console.error("Failed to send push notifications", pushErr);
            }

            res.status(201).json(newEvent);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        res.status(405).json({ message: 'Method not allowed' });
    }
}