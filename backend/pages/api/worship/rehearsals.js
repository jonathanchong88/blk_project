const db = require('../../../db');
const { STUDIO_ROLES, requireRole } = require('../../../middleware/auth');

const SETTINGS_KEY = 'ps_worship_rehearsals';
const requireWorshipManage = requireRole([...STUDIO_ROLES, 'worship_leader']);

function isMissingTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /worship_rehearsals/i.test(error.message || '')
  );
}

async function readFallbackList() {
  const { data } = await db
    .from('site_settings')
    .select('value')
    .eq('key_name', SETTINGS_KEY)
    .single();
  return Array.isArray(data?.value) ? data.value : [];
}

async function writeFallbackList(list) {
  await db.from('site_settings').upsert(
    {
      key_name: SETTINGS_KEY,
      value: list,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key_name' }
  );
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { event_id } = req.query || {};
    try {
      let query = db
        .from('worship_rehearsals')
        .select('*')
        .order('rehearsal_date', { ascending: true });

      if (event_id) {
        query = query.eq('event_id', event_id);
      }

      const { data, error } = await query;
      if (!error) {
        return res.json(Array.isArray(data) ? data : []);
      }

      if (!isMissingTable(error)) throw error;

      let rows = await readFallbackList();
      if (event_id) {
        rows = rows.filter((r) => String(r.event_id) === String(event_id));
      }
      rows.sort((a, b) => String(a.rehearsal_date || '').localeCompare(String(b.rehearsal_date || '')));
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    const auth = await requireWorshipManage(req, res);
    if (!auth) return;

    const {
      event_id,
      rehearsal_date,
      start_time = '',
      end_time = '',
      location = '',
      notes = '',
    } = req.body || {};

    if (!event_id || !rehearsal_date) {
      return res.status(400).json({ message: 'event_id and rehearsal_date are required' });
    }

    const payload = {
      event_id,
      rehearsal_date: String(rehearsal_date).slice(0, 10),
      start_time: String(start_time || '').trim(),
      end_time: String(end_time || '').trim(),
      location: String(location || '').trim(),
      notes: String(notes || '').trim(),
    };

    try {
      const { data, error } = await db
        .from('worship_rehearsals')
        .insert([payload])
        .select()
        .single();

      if (!error) {
        return res.status(201).json(data);
      }

      if (!isMissingTable(error)) throw error;

      const list = await readFallbackList();
      const created = {
        id: `reh-${Date.now()}`,
        ...payload,
        created_at: new Date().toISOString(),
      };
      list.push(created);
      await writeFallbackList(list);
      return res.status(201).json(created);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    const auth = await requireWorshipManage(req, res);
    if (!auth) return;

    const id = req.query?.id || req.body?.id;
    if (!id) return res.status(400).json({ message: 'Rehearsal slot id is required' });

    try {
      const { error } = await db
        .from('worship_rehearsals')
        .delete()
        .eq('id', id);

      if (!error) {
        return res.status(200).json({ deleted: true, id });
      }

      if (!isMissingTable(error)) throw error;

      const list = await readFallbackList();
      const next = list.filter((item) => String(item.id) !== String(id));
      await writeFallbackList(next);
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
