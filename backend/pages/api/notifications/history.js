const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];
const LOGS_SETTINGS_KEY = 'ps_push_broadcast_logs';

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

function isMissingLogsTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /push_broadcast_logs/i.test(error.message || '')
  );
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

    const { data, error } = await supabase
      .from('push_broadcast_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (!error) {
      return res.status(200).json(Array.isArray(data) ? data : []);
    }

    if (!isMissingLogsTable(error)) {
      throw error;
    }

    // Fallback to site_settings if push_broadcast_logs table is not yet migrated
    const { data: settingsRow, error: settingsErr } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key_name', LOGS_SETTINGS_KEY)
      .single();

    if (settingsErr && settingsErr.code !== 'PGRST116') {
      throw settingsErr;
    }

    const logs = Array.isArray(settingsRow?.value) ? settingsRow.value : [];
    return res.status(200).json(logs.slice(0, 20));
  } catch (err) {
    console.error('Push history error:', err);
    return res.status(500).json({ error: err.message });
  }
}
