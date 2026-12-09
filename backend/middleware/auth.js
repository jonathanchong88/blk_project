const supabase = require('../db');

const ALL_ROLES = [
    'member',
    'editor',
    'worship_leader',
    'usher',
    'pastor',
    'admin',
    'developer',
];

const STUDIO_ROLES = ['admin', 'editor', 'developer'];

const authenticateToken = async (req) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) return null;

    try {
        // Use Supabase native auth to verify the JWT
        const { data: { user }, error } = await supabase.auth.getUser(token);
        if (error || !user) return null;

        const auth_id = user.id;

        // Map the UUID back to the public.users integer ID so we don't break existing routes
        const { data: publicUser, error: dbError } = await supabase
            .from('users')
            .select('id, username, role, is_active')
            .eq('auth_id', auth_id)
            .single();

        if (dbError || !publicUser) return null;

        return {
            id: publicUser.id,           // Integer ID
            username: publicUser.username,
            role: publicUser.role,
            is_active: publicUser.is_active,
            auth_id: auth_id             // UUID
        };
    } catch (err) {
        return null;
    }
};

function requireRole(allowedRoles = STUDIO_ROLES) {
    const allowedSet = new Set(Array.isArray(allowedRoles) ? allowedRoles : []);

    return async (req, res) => {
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
            const { data, error } = await supabase
                .from('users')
                .select('role, is_active')
                .eq('id', user.id)
                .single();

            if (error || !data || data.is_active === false || !allowedSet.has(data.role)) {
                res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
                return null;
            }

            return { user, role: data.role };
        } catch {
            res.status(500).json({ message: 'Internal server error' });
            return null;
        }
    };
}

module.exports = {
    ALL_ROLES,
    STUDIO_ROLES,
    authenticateToken,
    requireRole,
};
