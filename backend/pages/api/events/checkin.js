import db from '../../../db';
import { authenticateToken } from '../../../middleware/auth';

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

export default async function handler(req, res) {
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

  if (req.method === 'GET') {
    const { event_id } = req.query;
    if (!event_id) return res.status(400).json({ message: 'event_id is required' });

    try {
      let { data, error } = await db
        .from('event_attendees')
        .select(`
          user_id,
          checked_in,
          guest_count,
          registration_status,
          user:users(id, name, username, avatar_url, phone)
        `)
        .eq('event_id', event_id);

      if (error) {
        const fallback = await db
          .from('event_attendees')
          .select(`
            user_id,
            checked_in,
            user:users(id, name, username, avatar_url, phone)
          `)
          .eq('event_id', event_id);
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;

      const attendees = (data || [])
        .filter((item) => item.user)
        .map((item) => ({
          ...item.user,
          checked_in: Boolean(item.checked_in),
          guest_count: Math.max(0, Number(item.guest_count) || 0),
          registration_status: item.registration_status || 'confirmed',
        }));

      res.json(attendees);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'POST') {
    const { event_id, user_id, checked_in = true } = req.body || {};
    if (!event_id || !user_id) {
      return res.status(400).json({ message: 'event_id and user_id are required' });
    }

    try {
      const { error } = await db
        .from('event_attendees')
        .upsert(
          { event_id, user_id, checked_in: Boolean(checked_in) },
          { onConflict: 'event_id, user_id' }
        );

      if (error) throw error;

      const { data: member } = await db
        .from('users')
        .select('id, name, username, avatar_url, phone')
        .eq('id', user_id)
        .single();

      let guestCount = 0;
      let registrationStatus = 'confirmed';
      try {
        const { data: attRow } = await db
          .from('event_attendees')
          .select('guest_count, registration_status')
          .eq('event_id', event_id)
          .eq('user_id', user_id)
          .single();
        if (attRow) {
          guestCount = Math.max(0, Number(attRow.guest_count) || 0);
          registrationStatus = attRow.registration_status || 'confirmed';
        }
      } catch (_) {
        // Fallback if columns not migrated yet
      }

      res.json({
        success: true,
        attendee: member
          ? {
              ...member,
              checked_in: Boolean(checked_in),
              guest_count: guestCount,
              registration_status: registrationStatus,
            }
          : {
              id: user_id,
              checked_in: Boolean(checked_in),
              guest_count: guestCount,
              registration_status: registrationStatus,
            },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'PUT') {
    const { event_id, user_id, checked_in } = req.body || {};
    if (!event_id || !user_id) {
      return res.status(400).json({ message: 'event_id and user_id are required' });
    }

    try {
      const { error } = await db
        .from('event_attendees')
        .update({ checked_in: Boolean(checked_in) })
        .eq('event_id', event_id)
        .eq('user_id', user_id);

      if (error) throw error;
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}
