const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');
export default async function handler(req, res) {

    const user = await authenticateToken(req);

    if (req.method === 'POST') {
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        const subscription = req.body;
        if (!subscription || !subscription.endpoint) {
            return res.status(400).json({ message: 'Invalid subscription object' });
        }

        try {
            const { data: existingSubs } = await supabase
                .from('push_subscriptions')
                .select('*')
                .eq('user_id', user.id);

            const isDuplicate = existingSubs?.some(sub => sub.subscription?.endpoint === subscription.endpoint);
            if (isDuplicate) {
                return res.status(200).json({ message: 'Subscription already exists' });
            }

            const { data, error } = await supabase
                .from('push_subscriptions')
                .insert([{
                    user_id: user.id,
                    subscription: subscription
                }])
                .select();

            if (error) throw error;
            res.status(201).json({ message: 'Subscription saved successfully', data: data[0] });
        } catch (err) {
            console.error("Push Subscription Error:", err);
            res.status(500).json({ error: err.message });
        }
    } else if (req.method === 'DELETE') {
        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        const { endpoint } = req.body || {};
        try {
            if (endpoint) {
                const { data: existingSubs, error: fetchErr } = await supabase
                    .from('push_subscriptions')
                    .select('id, subscription')
                    .eq('user_id', user.id);
                if (fetchErr) throw fetchErr;

                const matchingIds = (existingSubs || [])
                    .filter((sub) => sub.subscription?.endpoint === endpoint)
                    .map((sub) => sub.id);

                if (matchingIds.length > 0) {
                    const { error: delErr } = await supabase
                        .from('push_subscriptions')
                        .delete()
                        .in('id', matchingIds);
                    if (delErr) throw delErr;
                }
            } else {
                const { error: delErr } = await supabase
                    .from('push_subscriptions')
                    .delete()
                    .eq('user_id', user.id);
                if (delErr) throw delErr;
            }

            res.json({ message: 'Unsubscribed successfully' });
        } catch (err) {
            console.error("Push Unsubscribe Error:", err);
            res.status(500).json({ error: err.message });
        }
    } else {
        res.status(405).json({ message: 'Method not allowed' });
    }
}
