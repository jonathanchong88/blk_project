const db = require('../../../../db');
const { STUDIO_ROLES, requireRole } = require('../../../../middleware/auth');
const requireWorshipManage = requireRole([...STUDIO_ROLES, 'worship_leader']);
export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      // Get role info
      const { data: role, error: roleError } = await db
        .from('worship_roles')
        .select('*')
        .eq('id', id)
        .single();
      
      if (roleError) throw roleError;

      // Get members with this role
      const { data: members, error: membersError } = await db
        .from('worship_team_member_roles')
        .select(`
          member:worship_team_members (*)
        `)
        .eq('role_id', id);

      if (membersError) throw membersError;

      const formattedMembers = members.map(m => m.member);

      res.json({ role, members: formattedMembers });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'POST') {
    const auth = await requireWorshipManage(req, res);
    if (!auth) return;

    const { member_id } = req.body;
    try {
      const { error } = await db
        .from('worship_team_member_roles')
        .insert({ role_id: id, member_id });
      
      if (error) {
          // Ignore duplicate key error (already has role)
          if (error.code !== '23505') throw error;
      }
      res.status(201).json({ message: 'Member added to role' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else if (req.method === 'DELETE') {
    const auth = await requireWorshipManage(req, res);
    if (!auth) return;

    const { member_id } = req.query;
    try {
      const { error } = await db
        .from('worship_team_member_roles')
        .delete()
        .eq('role_id', id)
        .eq('member_id', member_id);
      
      if (error) throw error;
      res.status(204).end();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}