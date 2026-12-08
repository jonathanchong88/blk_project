const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function getUserRole(user) {
  if (!user) return null;
  const { data, error } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  if (error || !data) return null;
  return data.role;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const role = await getUserRole(user);
    if (!role || !STUDIO_ROLES.includes(role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }

    const [{ data: subs, error: subsErr }, { data: users }, { data: worshipTeam }] =
      await Promise.all([
        supabase.from('push_subscriptions').select('id, user_id'),
        supabase.from('users').select('id, role'),
        supabase.from('worship_team').select('user_id'),
      ]);

    if (subsErr) throw subsErr;

    const subscriptions = Array.isArray(subs) ? subs : [];
    const leaderIds = new Set(
      (users || [])
        .filter((u) => STUDIO_ROLES.includes(u.role))
        .map((u) => String(u.id))
    );
    const worshipIds = new Set(
      (worshipTeam || [])
        .filter((w) => w.user_id != null)
        .map((w) => String(w.user_id))
    );

    const leadersCount = subscriptions.filter((s) =>
      leaderIds.has(String(s.user_id))
    ).length;
    const worshipCount = subscriptions.filter((s) =>
      worshipIds.has(String(s.user_id))
    ).length;

    return res.status(200).json({
      total_subscribers: subscriptions.length,
      audiences: {
        all: subscriptions.length,
        worship: worshipCount,
        leaders: leadersCount,
      },
    });
  } catch (err) {
    console.error('Push stats error:', err);
    return res.status(500).json({ error: err.message });
  }
}
