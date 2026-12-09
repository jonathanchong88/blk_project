const webpush = require('web-push');
const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];
const VALID_AUDIENCES = new Set(['all', 'worship', 'leaders', 'self']);
const LOGS_SETTINGS_KEY = 'ps_push_broadcast_logs';

async function persistBroadcastLog(entry) {
  try {
    const { error } = await supabase.from('push_broadcast_logs').insert([entry]);
    if (!error) return;
  } catch {
    // fall through to site_settings fallback
  }

  try {
    const { data: existing } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key_name', LOGS_SETTINGS_KEY)
      .single();

    const prev = Array.isArray(existing?.value) ? existing.value : [];
    const next = [{ id: `log-${Date.now()}`, ...entry }, ...prev].slice(0, 50);

    await supabase.from('site_settings').upsert(
      {
        key_name: LOGS_SETTINGS_KEY,
        value: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key_name' }
    );
  } catch (fallbackErr) {
    console.warn('Could not persist push broadcast log:', fallbackErr?.message);
  }
}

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

function normalizeTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '/';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '/';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '/';
  }
  return '/';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const role = await getUserRole(user);
    if (!role || !STUDIO_ROLES.includes(role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  const { title, body, url = '/', audience = 'all', event_id } = req.body || {};
  if (!title || !String(title).trim() || !body || !String(body).trim()) {
    return res.status(400).json({ message: 'Title and message body are required' });
  }

  const targetAudience = VALID_AUDIENCES.has(audience) ? audience : 'all';

  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return res.status(500).json({
      message: 'VAPID keys are not configured on the server',
    });
  }

  webpush.setVapidDetails(
    'mailto:admin@powerstation.my',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );

  try {
    const { data: allSubs, error: subsErr } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (subsErr) throw subsErr;

    let targets = Array.isArray(allSubs) ? allSubs : [];

    if (targetAudience === 'self') {
      targets = targets.filter((s) => String(s.user_id) === String(user.id));
    } else if (targetAudience === 'leaders') {
      const { data: leaders } = await supabase
        .from('users')
        .select('id, role')
        .in('role', STUDIO_ROLES);
      const leaderIds = new Set((leaders || []).map((u) => String(u.id)));
      targets = targets.filter((s) => leaderIds.has(String(s.user_id)));
    } else if (targetAudience === 'worship') {
      let memberEmails = [];
      if (event_id) {
        const { data: assigned } = await supabase
          .from('worship_schedule_entries')
          .select('member:worship_team_members(email)')
          .eq('event_id', event_id);
        memberEmails = (assigned || [])
          .map((row) => row.member?.email?.toLowerCase())
          .filter(Boolean);
      } else {
        const { data: worshipTeam } = await supabase
          .from('worship_team_members')
          .select('email');
        memberEmails = (worshipTeam || [])
          .map((w) => w.email?.toLowerCase())
          .filter(Boolean);
      }

      const emailSet = new Set(memberEmails);
      const { data: usersList } = await supabase
        .from('users')
        .select('id, email');
      const worshipIds = new Set(
        (usersList || [])
          .filter((u) => u.email && emailSet.has(u.email.toLowerCase()))
          .map((u) => String(u.id))
      );
      targets = targets.filter((s) => worshipIds.has(String(s.user_id)));
    }

    const payload = JSON.stringify({
      title: String(title).trim(),
      body: String(body).trim(),
      url: normalizeTargetUrl(url),
    });

    let sent = 0;
    let failed = 0;
    let pruned = 0;

    await Promise.all(
      targets.map(async (sub) => {
        try {
          await webpush.sendNotification(sub.subscription, payload);
          sent += 1;
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            pruned += 1;
            await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          } else {
            failed += 1;
          }
        }
      })
    );

    await persistBroadcastLog({
      title: String(title).trim(),
      body: String(body).trim(),
      url: normalizeTargetUrl(url),
      audience: targetAudience,
      sent_by: user.id,
      sent_by_name: user.username || `Admin #${user.id}`,
      delivered_count: sent,
      failed_count: failed,
      pruned_count: pruned,
      created_at: new Date().toISOString(),
    });

    return res.status(200).json({
      sent,
      failed,
      pruned,
      total_targeted: targets.length,
    });
  } catch (err) {
    console.error('Push broadcast error:', err);
    return res.status(500).json({ error: err.message });
  }
}
