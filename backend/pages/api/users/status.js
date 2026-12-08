import db from '../../../db';
import { authenticateToken } from '../../../middleware/auth';

const STUDIO_ROLES = ['admin', 'developer', 'editor'];

export default async function handler(req, res) {
  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  if (req.method === 'PUT') {
    const { user_id, is_active, role } = req.body || {};
    if (!user_id) {
      return res.status(400).json({ message: 'user_id is required' });
    }

    try {
      const { data: requester, error: reqErr } = await db
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();

      if (reqErr || !requester || !STUDIO_ROLES.includes(requester.role)) {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const updatePayload = {};
      if (typeof is_active === 'boolean') {
        updatePayload.is_active = is_active;
      }
      if (role && typeof role === 'string') {
        updatePayload.role = role;
      }

      if (Object.keys(updatePayload).length === 0) {
        return res.status(400).json({ message: 'No valid fields to update' });
      }

      const { data, error } = await db
        .from('users')
        .update(updatePayload)
        .eq('id', user_id)
        .select()
        .single();

      if (error) throw error;

      res.json({ success: true, user: data });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}
