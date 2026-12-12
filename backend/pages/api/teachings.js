const supabase = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

const SETTINGS_KEY = 'ps_teachings';
const STUDIO_ROLES = ['admin', 'editor', 'developer'];

async function getUserRole(user) {
  if (!user) return null;
  const { data, error } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  if (error || !data) return null;
  return data.role;
}

async function readTeachings() {
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key_name', SETTINGS_KEY)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return [];
    throw error;
  }

  return Array.isArray(data?.value) ? data.value : [];
}

async function writeTeachings(items) {
  const { error } = await supabase
    .from('site_settings')
    .upsert(
      {
        key_name: SETTINGS_KEY,
        value: items,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key_name' }
    );
  if (error) throw error;
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const includeDrafts = req.query.include_drafts === '1' || req.query.include_drafts === 'true';
      let canSeeDrafts = false;

      if (includeDrafts) {
        const user = await authenticateToken(req);
        const role = await getUserRole(user);
        canSeeDrafts = Boolean(role && STUDIO_ROLES.includes(role));
      }

      const items = await readTeachings();
      const filtered = canSeeDrafts
        ? items
        : items.filter((item) => item.status === 'published');

      filtered.sort(
        (a, b) => new Date(b.sermon_date || b.updated_at || 0) - new Date(a.sermon_date || a.updated_at || 0)
      );

      return res.status(200).json(filtered);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // Write methods require Studio role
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

  if (req.method === 'POST') {
    const {
      title,
      series_name = '',
      speaker = '',
      sermon_date = new Date().toISOString().slice(0, 10),
      duration = '',
      youtube_url = '',
      pdf_url = '',
      pdf_label = '',
      linked_event_id = '',
      notes = '',
      status = 'published',
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Title is required' });
    }

    try {
      const items = await readTeachings();
      const now = new Date().toISOString();
      const newItem = {
        id: `tch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(title).trim(),
        series_name: String(series_name || '').trim(),
        speaker: String(speaker).trim(),
        sermon_date,
        duration: String(duration).trim(),
        youtube_url: String(youtube_url).trim(),
        pdf_url: String(pdf_url).trim(),
        pdf_label: String(pdf_label).trim(),
        linked_event_id: linked_event_id ? String(linked_event_id) : '',
        notes: String(notes),
        status: status === 'draft' ? 'draft' : 'published',
        created_at: now,
        updated_at: now,
      };

      const next = [newItem, ...items];
      await writeTeachings(next);
      return res.status(201).json(newItem);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT') {
    const { id, ...updates } = req.body || {};
    if (!id) return res.status(400).json({ message: 'Teaching id is required' });

    try {
      const items = await readTeachings();
      const index = items.findIndex((item) => String(item.id) === String(id));
      if (index === -1) {
        return res.status(404).json({ message: 'Teaching not found' });
      }

      const updated = {
        ...items[index],
        title: updates.title !== undefined ? String(updates.title).trim() : items[index].title,
        series_name:
          updates.series_name !== undefined
            ? String(updates.series_name || '').trim()
            : items[index].series_name || '',
        speaker: updates.speaker !== undefined ? String(updates.speaker).trim() : items[index].speaker,
        sermon_date: updates.sermon_date !== undefined ? updates.sermon_date : items[index].sermon_date,
        duration: updates.duration !== undefined ? String(updates.duration).trim() : items[index].duration,
        youtube_url: updates.youtube_url !== undefined ? String(updates.youtube_url).trim() : items[index].youtube_url,
        pdf_url: updates.pdf_url !== undefined ? String(updates.pdf_url).trim() : items[index].pdf_url,
        pdf_label: updates.pdf_label !== undefined ? String(updates.pdf_label).trim() : items[index].pdf_label,
        linked_event_id:
          updates.linked_event_id !== undefined
            ? updates.linked_event_id
              ? String(updates.linked_event_id)
              : ''
            : items[index].linked_event_id,
        notes: updates.notes !== undefined ? String(updates.notes) : items[index].notes,
        status:
          updates.status !== undefined
            ? updates.status === 'draft'
              ? 'draft'
              : 'published'
            : items[index].status,
        updated_at: new Date().toISOString(),
      };

      items[index] = updated;
      await writeTeachings(items);
      return res.status(200).json(updated);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    const id = req.query.id || req.body?.id;
    if (!id) return res.status(400).json({ message: 'Teaching id is required' });

    try {
      const items = await readTeachings();
      const next = items.filter((item) => String(item.id) !== String(id));
      await writeTeachings(next);
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
