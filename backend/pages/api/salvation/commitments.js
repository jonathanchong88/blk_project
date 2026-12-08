const db = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

const SETTINGS_KEY = 'ps_connect_crm_meta';
const STUDIO_ROLES = ['admin', 'editor', 'developer'];
const VALID_STATUSES = new Set(['new', 'contacted', 'connected']);

async function getUserRole(user) {
  if (!user) return null;
  const { data, error } = await supabaseOrDbSelectRole(user.id);
  if (error || !data) return null;
  return data.role;
}

async function supabaseOrDbSelectRole(userId) {
  return db.from('users').select('role').eq('id', userId).single();
}

async function readMetaMap() {
  const { data, error } = await db
    .from('site_settings')
    .select('value')
    .eq('key_name', SETTINGS_KEY)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return {};
    throw error;
  }

  return data?.value && typeof data.value === 'object' && !Array.isArray(data.value)
    ? data.value
    : {};
}

async function writeMetaMap(metaMap) {
  const { error } = await db
    .from('site_settings')
    .upsert(
      {
        key_name: SETTINGS_KEY,
        value: metaMap,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key_name' }
    );
  if (error) throw error;
}

export default async function handler(req, res) {
  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const role = await getUserRole(user);
    if (!role || !STUDIO_ROLES.includes(role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  if (req.method === 'GET') {
    try {
      const [{ data, error }, metaMap] = await Promise.all([
        db
          .from('salvation_commitments')
          .select('*')
          .order('created_at', { ascending: false }),
        readMetaMap().catch(() => ({})),
      ]);

      if (error) {
        console.error('Database error in salvation_commitments:', error);
        throw error;
      }

      const merged = (data || []).map((row) => {
        const meta = metaMap[String(row.id)] || {};
        return {
          ...row,
          card_type: meta.card_type || 'salvation',
          notes: meta.notes || '',
          status: VALID_STATUSES.has(meta.status) ? meta.status : 'new',
          assigned_to: meta.assigned_to || '',
          assigned_name: meta.assigned_name || '',
          pastoral_notes: meta.pastoral_notes || '',
          updated_at: meta.updated_at || row.created_at,
        };
      });

      return res.status(200).json(merged);
    } catch (err) {
      console.error('Catch error in salvation_commitments:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PATCH') {
    const { id, status, assigned_to, assigned_name, pastoral_notes } = req.body || {};

    if (!id) {
      return res.status(400).json({ message: 'Card id is required' });
    }

    if (status !== undefined && !VALID_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    try {
      const metaMap = await readMetaMap();
      const existing = metaMap[String(id)] || {
        card_type: 'salvation',
        notes: '',
        status: 'new',
        assigned_to: '',
        assigned_name: '',
        pastoral_notes: '',
      };

      const updated = {
        ...existing,
        ...(status !== undefined ? { status } : {}),
        ...(assigned_to !== undefined ? { assigned_to: String(assigned_to || '') } : {}),
        ...(assigned_name !== undefined ? { assigned_name: String(assigned_name || '') } : {}),
        ...(pastoral_notes !== undefined ? { pastoral_notes: String(pastoral_notes || '') } : {}),
        updated_at: new Date().toISOString(),
      };

      metaMap[String(id)] = updated;
      await writeMetaMap(metaMap);

      return res.status(200).json({ id, ...updated });
    } catch (err) {
      console.error('Failed to update connect card:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).end();
}