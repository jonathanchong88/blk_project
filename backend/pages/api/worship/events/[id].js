// backend/pages/api/worship/events/[id].js
import db from '../../../../db';
import { authenticateToken } from '../../../../middleware/auth';

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function getUserRole(user) {
  if (!user) return null;
  const { data, error } = await db
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  if (error || !data) return null;
  return data.role;
}

export default async function handler(req, res) {
  const { id } = req.query; // event_id

  if (req.method === 'GET') {
    try {
      const { data, error } = await db
        .from('worship_event_details')
        .select('*')
        .eq('event_id', id)
        .single();

      // If no row found, return empty object instead of error
      if (error && error.code !== 'PGRST116') throw error;

      res.json(data || {});
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'POST' || req.method === 'PUT') {
    const user = await authenticateToken(req);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    try {
      const role = await getUserRole(user);
      if (!role || !STUDIO_ROLES.includes(role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }

      const { rehearsal_date = null, worship_leader_id = null, rehearsal_notes = null } = req.body || {};

      let { data, error } = await db
        .from('worship_event_details')
        .upsert(
          {
            event_id: id,
            rehearsal_date: rehearsal_date || null,
            worship_leader_id: worship_leader_id || null,
            rehearsal_notes: rehearsal_notes ?? null,
          },
          { onConflict: 'event_id' }
        )
        .select()
        .single();

      if (
        error &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          /rehearsal_notes/i.test(error.message || ''))
      ) {
        const fallback = await db
          .from('worship_event_details')
          .upsert(
            {
              event_id: id,
              rehearsal_date: rehearsal_date || null,
              worship_leader_id: worship_leader_id || null,
            },
            { onConflict: 'event_id' }
          )
          .select()
          .single();
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}
