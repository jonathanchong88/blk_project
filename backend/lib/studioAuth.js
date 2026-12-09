const { STUDIO_ROLES, requireRole } = require('../middleware/auth');

const requireStudioRole = requireRole(STUDIO_ROLES);

module.exports = {
  STUDIO_ROLES,
  requireStudioRole,
};
