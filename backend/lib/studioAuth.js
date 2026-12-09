const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function requireStudioRole(req, res) {
  const user = await authenticateToken(req);
  if (!user) {
    res.status(401).json({ message: 'Unauthorized' });
    return null;
  }

  if (user.is_active === false) {
    res.status(403).json({ message: 'Forbidden: Account pending approval' });
    return null;
  }

  try {
    const { data, error } = await db
      .from('users')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (error || !data || data.is_active === false || !STUDIO_ROLES.includes(data.role)) {
      res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      return null;
    }

    return { user, role: data.role };
  } catch (err) {
    res.status(500).json({ error: err.message });
    return null;
  }
}

module.exports = {
  STUDIO_ROLES,
  requireStudioRole,
};
