import db from '../../../db';
import { authenticateToken } from '../../../middleware/auth';
import { requireStudioRole } from '../../../lib/studioAuth';

const STUDIO_ROLES = ['admin', 'editor', 'developer'];
const VALID_RSVP_STATUSES = new Set(['pending', 'confirmed', 'declined']);

const BASE_SCHEDULE_SELECT = `
  id,
  event_id,
  role:worship_roles(id, name),
  member:worship_team_members(id, name, email, phone)
`;

const SCHEDULE_SELECT = `
  id,
  event_id,
  rsvp_status,
  role:worship_roles(id, name),
  member:worship_team_members(id, name, email, phone)
`;

function isMissingRsvpColumn(error) {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /rsvp_status/i.test(error.message || '')
  );
}

function normalizeEntry(entry) {
  if (!entry) return entry;
  return {
    ...entry,
    rsvp_status: entry.rsvp_status || 'pending',
  };
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      let { data, error } = await db
        .from('worship_schedule_entries')
        .select(SCHEDULE_SELECT)
        .order('role_id');

      if (isMissingRsvpColumn(error)) {
        const fallback = await db
          .from('worship_schedule_entries')
          .select(BASE_SCHEDULE_SELECT)
          .order('role_id');
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;
      res.json((data || []).map(normalizeEntry));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'POST') {
    const auth = await requireStudioRole(req, res);
    if (!auth) return;

    const { event_id, role_id, member_id } = req.body;

    try {
      let { data, error } = await db
        .from('worship_schedule_entries')
        .insert({ event_id, role_id, member_id, rsvp_status: 'pending' })
        .select(SCHEDULE_SELECT)
        .single();

      if (isMissingRsvpColumn(error)) {
        const fallback = await db
          .from('worship_schedule_entries')
          .insert({ event_id, role_id, member_id })
          .select(BASE_SCHEDULE_SELECT)
          .single();
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;
      res.status(201).json(normalizeEntry(data));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'PUT') {
    const user = await authenticateToken(req);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    const { id, rsvp_status } = req.body || {};
    if (!id || !VALID_RSVP_STATUSES.has(rsvp_status)) {
      return res.status(400).json({ message: 'Valid schedule entry id and rsvp_status are required' });
    }

    try {
      const [{ data: caller, error: callerErr }, entryRes] = await Promise.all([
        db.from('users').select('id, role, name, username').eq('id', user.id).single(),
        db.from('worship_schedule_entries').select(BASE_SCHEDULE_SELECT).eq('id', id).single(),
      ]);

      if (callerErr || !caller) {
        return res.status(403).json({ message: 'Forbidden: User profile not found' });
      }
      if (entryRes.error || !entryRes.data) {
        return res.status(404).json({ message: 'Schedule entry not found' });
      }

      const existing = entryRes.data;
      const isStudio = STUDIO_ROLES.includes(caller.role);
      const callerEmail = (user.email || caller.username || '').trim().toLowerCase();
      const callerName = (caller.name || '').trim().toLowerCase();
      const entryEmail = (existing.member?.email || '').trim().toLowerCase();
      const entryName = (existing.member?.name || '').trim().toLowerCase();
      const isAssignee = Boolean(
        (callerEmail && entryEmail && callerEmail === entryEmail) ||
        (!entryEmail && callerName && entryName && callerName === entryName)
      );

      if (!isStudio && !isAssignee) {
        return res.status(403).json({ message: 'Forbidden: Cannot update another member RSVP' });
      }

      const { data, error } = await db
        .from('worship_schedule_entries')
        .update({ rsvp_status })
        .eq('id', id)
        .select(SCHEDULE_SELECT)
        .single();

      if (isMissingRsvpColumn(error)) {
        return res.status(400).json({
          error:
            'Missing rsvp_status column on worship_schedule_entries. Run: ALTER TABLE worship_schedule_entries ADD COLUMN IF NOT EXISTS rsvp_status TEXT DEFAULT \'pending\';',
        });
      }

      if (error) throw error;
      res.json(normalizeEntry(data));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'DELETE') {
    const auth = await requireStudioRole(req, res);
    if (!auth) return;

    const { id } = req.query;
    try {
      const { error } = await db.from('worship_schedule_entries').delete().eq('id', id);
      if (error) throw error;
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}
