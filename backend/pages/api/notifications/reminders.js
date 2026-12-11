const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');
const { dispatchPushToTargets } = require('../../../lib/pushHelper');

const DEDUP_SETTINGS_KEY = 'ps_reminder_dedup_log';
const WINDOW_MS = 24 * 60 * 60 * 1000;

function extractCronSecret(req) {
  const headerSecret = req.headers?.['x-cron-secret'];
  if (headerSecret && typeof headerSecret === 'string') return headerSecret.trim();
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

async function authorizeCronOrAdmin(req) {
  const configuredSecret = process.env.CRON_SECRET;
  const providedSecret = extractCronSecret(req);
  if (configuredSecret && providedSecret && providedSecret === configuredSecret) {
    return { authorized: true, actorId: null, actorName: 'Daily Reminder Cron' };
  }

  const user = await authenticateToken(req);
  if (!user) {
    return { authorized: false, status: 401, message: 'Unauthorized' };
  }

  const { data: userData, error } = await supabase
    .from('users')
    .select('role, username')
    .eq('id', user.id)
    .single();

  if (error || userData?.role !== 'admin') {
    return {
      authorized: false,
      status: 403,
      message: 'Forbidden: Admin role or cron secret required',
    };
  }

  return {
    authorized: true,
    actorId: user.id,
    actorName: userData.username || `Admin #${user.id}`,
  };
}

async function loadRecentDedupMap(nowMs) {
  const recent = {};
  try {
    const { data } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key_name', DEDUP_SETTINGS_KEY)
      .single();

    if (data?.value && typeof data.value === 'object') {
      for (const [key, ts] of Object.entries(data.value)) {
        const parsed = Date.parse(ts);
        if (!Number.isNaN(parsed) && nowMs - parsed < WINDOW_MS) {
          recent[key] = ts;
        }
      }
    }
  } catch {
    // Ignore missing settings row
  }
  return recent;
}

async function saveDedupMap(dedupMap, nowIso) {
  try {
    await supabase.from('site_settings').upsert(
      {
        key_name: DEDUP_SETTINGS_KEY,
        value: dedupMap,
        updated_at: nowIso,
      },
      { onConflict: 'key_name' }
    );
  } catch (err) {
    console.warn('Could not persist reminder dedup log:', err?.message);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const authResult = await authorizeCronOrAdmin(req);
    if (!authResult.authorized) {
      return res.status(authResult.status).json({ message: authResult.message });
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const windowEndIso = new Date(nowMs + WINDOW_MS).toISOString();

    const { data: upcomingEvents, error: eventsErr } = await supabase
      .from('events')
      .select('id, title, date, location')
      .gte('date', nowIso)
      .lte('date', windowEndIso)
      .order('date', { ascending: true });

    if (eventsErr) throw eventsErr;

    const events = Array.isArray(upcomingEvents) ? upcomingEvents : [];
    const dedupMap = await loadRecentDedupMap(nowMs);

    const { data: allSubs } = await supabase.from('push_subscriptions').select('*');
    const subscriptions = Array.isArray(allSubs) ? allSubs : [];

    const { data: allUsers } = await supabase.from('users').select('id, email');
    const usersList = Array.isArray(allUsers) ? allUsers : [];

    let eventRemindersSent = 0;
    let rehearsalRemindersSent = 0;
    let skippedDuplicates = 0;

    for (const event of events) {
      const eventKey = `event-reminder:${event.id}`;
      if (dedupMap[eventKey]) {
        skippedDuplicates += 1;
      } else {
        let attendeeRows = [];
        const { data: attWithStatus, error: attErr } = await supabase
          .from('event_attendees')
          .select('user_id, registration_status')
          .eq('event_id', event.id);

        if (!attErr && Array.isArray(attWithStatus)) {
          attendeeRows = attWithStatus.filter((r) => r.registration_status !== 'waitlisted');
        } else {
          const { data: attFallback } = await supabase
            .from('event_attendees')
            .select('user_id')
            .eq('event_id', event.id);
          attendeeRows = Array.isArray(attFallback) ? attFallback : [];
        }

        const attendeeUserIds = new Set(attendeeRows.map((r) => String(r.user_id)));
        const attendeeSubs = subscriptions.filter((s) => attendeeUserIds.has(String(s.user_id)));

        if (attendeeSubs.length > 0) {
          const result = await dispatchPushToTargets({
            supabase,
            targets: attendeeSubs,
            title: `Tomorrow: ${event.title}`,
            body: event.location
              ? `Reminder: ${event.title} at ${event.location} starts within 24 hours.`
              : `Reminder: ${event.title} starts within 24 hours.`,
            url: `/events/${event.id}`,
            audience: 'all',
            sentBy: authResult.actorId,
            sentByName: authResult.actorName,
          });
          eventRemindersSent += result.sent;
        }
        dedupMap[eventKey] = nowIso;
      }

      const rehearsalKey = `rehearsal-reminder:${event.id}`;
      if (dedupMap[rehearsalKey]) {
        skippedDuplicates += 1;
      } else {
        const { data: scheduleRows } = await supabase
          .from('worship_schedule_entries')
          .select('member:worship_team_members(email)')
          .eq('event_id', event.id);

        const scheduledEmails = new Set(
          (Array.isArray(scheduleRows) ? scheduleRows : [])
            .map((r) => r.member?.email?.toLowerCase())
            .filter(Boolean)
        );

        const worshipUserIds = new Set(
          usersList
            .filter((u) => u.email && scheduledEmails.has(u.email.toLowerCase()))
            .map((u) => String(u.id))
        );

        const worshipSubs = subscriptions.filter((s) => worshipUserIds.has(String(s.user_id)));
        if (worshipSubs.length > 0) {
          const result = await dispatchPushToTargets({
            supabase,
            targets: worshipSubs,
            title: `Rehearsal Reminder: ${event.title}`,
            body: `You are scheduled to serve at ${event.title} within the next 24 hours.`,
            url: `/events/${event.id}`,
            audience: 'worship',
            sentBy: authResult.actorId,
            sentByName: authResult.actorName,
          });
          rehearsalRemindersSent += result.sent;
        }
        dedupMap[rehearsalKey] = nowIso;
      }
    }

    await saveDedupMap(dedupMap, nowIso);

    return res.status(200).json({
      ok: true,
      events_checked: events.length,
      event_reminders_sent: eventRemindersSent,
      rehearsal_reminders_sent: rehearsalRemindersSent,
      skipped_duplicates: skippedDuplicates,
    });
  } catch (err) {
    console.error('Daily reminders cron error:', err);
    return res.status(500).json({ error: err.message });
  }
}
