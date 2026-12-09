const db = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];
const CRM_META_KEY = 'ps_connect_crm_meta';

function getCutoffDate(range) {
  const now = new Date();
  if (range === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (range === '90d') {
    return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const { data: userData, error: roleError } = await db
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (roleError || !userData || !STUDIO_ROLES.includes(userData.role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  const rangeParam = String(req.query?.range || '30d');
  const range = ['30d', '90d', 'all'].includes(rangeParam) ? rangeParam : '30d';
  const cutoff = getCutoffDate(range);

  try {
    const [eventsRes, attendeesRes, commitmentsRes, metaRes, subsRes] = await Promise.all([
      db.from('events').select('id, title, date').order('date', { ascending: false }),
      db.from('event_attendees').select('event_id, checked_in'),
      db.from('salvation_commitments').select('id, created_at'),
      db.from('site_settings').select('value').eq('key_name', CRM_META_KEY).single(),
      db.from('push_subscriptions').select('id'),
    ]);

    if (eventsRes.error) throw eventsRes.error;
    if (attendeesRes.error) throw attendeesRes.error;

    const allEvents = Array.isArray(eventsRes.data) ? eventsRes.data : [];
    const allAttendees = Array.isArray(attendeesRes.data) ? attendeesRes.data : [];

    const statsByEvent = new Map();
    for (const row of allAttendees) {
      const key = String(row.event_id);
      const current = statsByEvent.get(key) || { rsvp: 0, checkedIn: 0 };
      current.rsvp += 1;
      if (row.checked_in) current.checkedIn += 1;
      statsByEvent.set(key, current);
    }

    const filteredEvents = allEvents.filter((ev) => {
      if (!cutoff) return true;
      return new Date(ev.date) >= cutoff;
    });

    const events_trend = filteredEvents
      .slice(0, 8)
      .reverse()
      .map((ev) => {
        const counts = statsByEvent.get(String(ev.id)) || { rsvp: 0, checkedIn: 0 };
        const conversion_pct =
          counts.rsvp > 0 ? Math.round((counts.checkedIn / counts.rsvp) * 100) : 0;
        return {
          id: ev.id,
          title: ev.title,
          date: ev.date,
          rsvp_count: counts.rsvp,
          checked_in_count: counts.checkedIn,
          conversion_pct,
        };
      });

    const commitments = Array.isArray(commitmentsRes.data) ? commitmentsRes.data : [];
    const metaMap =
      !metaRes.error && metaRes.data?.value && typeof metaRes.data.value === 'object'
        ? metaRes.data.value
        : {};

    const crm_pipeline = { new: 0, contacted: 0, connected: 0, total: 0 };
    for (const row of commitments) {
      if (cutoff && row.created_at && new Date(row.created_at) < cutoff) {
        continue;
      }
      const status = metaMap[String(row.id)]?.status || 'new';
      if (status === 'contacted') crm_pipeline.contacted += 1;
      else if (status === 'connected') crm_pipeline.connected += 1;
      else crm_pipeline.new += 1;
      crm_pipeline.total += 1;
    }

    const push_subscribers = Array.isArray(subsRes.data) ? subsRes.data.length : 0;

    return res.status(200).json({
      range,
      events_trend,
      crm_pipeline,
      push_subscribers,
    });
  } catch (err) {
    console.error('Studio analytics error:', err);
    return res.status(500).json({ error: err.message });
  }
}
