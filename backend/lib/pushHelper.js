const webpush = require('web-push');

const LOGS_SETTINGS_KEY = 'ps_push_broadcast_logs';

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

function ensureVapidConfigured(webpushClient = webpush) {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpushClient.setVapidDetails('mailto:admin@powerstation.my', pub, priv);
  return true;
}

async function persistBroadcastLog(supabase, entry) {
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

async function dispatchPushToTargets({
  supabase,
  targets = [],
  title,
  body,
  url = '/',
  audience = 'all',
  sentBy = null,
  sentByName = 'System',
  webpushClient = webpush,
  logWhenEmpty = true,
}) {
  const cleanTitle = String(title || '').trim();
  const cleanBody = String(body || '').trim();
  const cleanUrl = normalizeTargetUrl(url);

  if (!ensureVapidConfigured(webpushClient)) {
    return { sent: 0, failed: 0, pruned: 0, total_targeted: targets.length, skipped: 'missing_vapid' };
  }

  const payload = JSON.stringify({
    title: cleanTitle,
    body: cleanBody,
    url: cleanUrl,
  });

  let sent = 0;
  let failed = 0;
  let pruned = 0;

  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpushClient.sendNotification(sub.subscription, payload);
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

  if (logWhenEmpty || targets.length > 0) {
    await persistBroadcastLog(supabase, {
      title: cleanTitle,
      body: cleanBody,
      url: cleanUrl,
      audience,
      sent_by: sentBy,
      sent_by_name: sentByName,
      delivered_count: sent,
      failed_count: failed,
      pruned_count: pruned,
      created_at: new Date().toISOString(),
    });
  }

  return { sent, failed, pruned, total_targeted: targets.length };
}

module.exports = {
  LOGS_SETTINGS_KEY,
  normalizeTargetUrl,
  ensureVapidConfigured,
  persistBroadcastLog,
  dispatchPushToTargets,
};
