const supabase = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const { dispatchPushToTargets } = require('../../lib/pushHelper');

export default async function handler(req, res) {
    if (req.method === 'GET') {
        try {
            const { data, error } = await supabase
                .from('news')
                .select('*')
                .order('date_from', { ascending: false });

            if (error) {
                console.error('Database query error in news.js:', error);
                return res.status(500).json({ error: error.message });
            }
            const includeDrafts = req.query.include_drafts === '1';
            const rows = Array.isArray(data) ? data : [];
            const filtered = includeDrafts
                ? rows
                : rows.filter((item) => item.status !== 'draft');
            return res.json(filtered);
        } catch (err) {
            console.error('Unhandled error in news GET:', err);
            return res.status(500).json({ error: err.message });
        }

    } else if (req.method === 'POST') {
        const user = await authenticateToken(req);
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        // member role cannot create news
        const { data: userData, error: userError } = await supabase
            .from('users')
            .select('role')
            .eq('id', user.id)
            .single();

        if (userError || !['admin', 'editor', 'developer'].includes(userData?.role)) {
            return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
        }

        const { title, description, image_url, date_from, date_to, documents, status, notify_subscribers = true } = req.body;
        if (!title || !date_from) {
            return res.status(400).json({ message: 'Title and Date From are required' });
        }

        try {
            const basePayload = {
                title,
                description,
                image_url: image_url || null,
                date_from,
                date_to: date_to || null,
                documents: documents || [],
                user_id: user.id,
            };

            let { data, error } = await supabase
                .from('news')
                .insert([{ ...basePayload, status: status || 'published' }])
                .select();

            if (error && (error.code === '42703' || error.code === 'PGRST204' || /status/i.test(error.message || ''))) {
                const fallback = await supabase.from('news').insert([basePayload]).select();
                data = fallback.data;
                error = fallback.error;
            }

            if (error) throw error;
            const createdNews = data[0];

            const effectiveStatus = createdNews?.status || status || 'published';
            if (effectiveStatus !== 'draft' && notify_subscribers !== false && createdNews?.id) {
                try {
                    const { data: subscriptions } = await supabase
                        .from('push_subscriptions')
                        .select('*');

                    if (subscriptions && subscriptions.length > 0) {
                        await dispatchPushToTargets({
                            supabase,
                            targets: subscriptions,
                            title: `Announcement: ${createdNews.title}`,
                            body: createdNews.description || 'A new announcement has been published.',
                            url: `/news/${createdNews.id}`,
                            audience: 'all',
                            sentBy: user.id,
                            sentByName: user.username || `Admin #${user.id}`,
                        });
                    }
                } catch (pushErr) {
                    console.error('Failed to send news push notifications:', pushErr);
                }
            }

            return res.status(201).json(createdNews);
        } catch (err) {
            console.error('Error creating news:', err);
            return res.status(500).json({ error: err.message });
        }

    } else {
        return res.status(405).json({ message: 'Method not allowed' });
    }
}
