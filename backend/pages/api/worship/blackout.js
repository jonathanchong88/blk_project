const db = require('../../../db');
const { authenticateToken, STUDIO_ROLES } = require('../../../middleware/auth');

const SETTINGS_KEY = 'ps_worship_blackout_dates';
const LEADER_ROLES = [...STUDIO_ROLES, 'worship_leader'];

function isMissingTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /worship_blackout_dates/i.test(error.message || '')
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
    const { mine, date } = req.query || {};
    let currentUser = null;
    if (mine === '1') {
      currentUser = await authenticateToken(req);
      if (!currentUser) return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
      let rows = [];
      const { data, error } = await db
        .from('worship_blackout_dates')
        .select('*')
        .order('start_date', { ascending: true });

      if (!error) {
        rows = Array.isArray(data) ? data : [];
      } else if (isMissingTable(error)) {
        rows = await readFallbackList();
      } else {
        throw error;
      }

      if (mine === '1' && currentUser) {
        const { data: userProfile } = await db
          .from('users')
          .select('email')
          .eq('id', currentUser.id)
          .single();
        const emailLower = (userProfile?.email || '').toLowerCase();
        rows = rows.filter(
          (r) =>
            String(r.user_id) === String(currentUser.id) ||
            (emailLower && (r.member_email || '').toLowerCase() === emailLower)
        );
      }

      if (date) {
        const target = String(date).slice(0, 10);
        rows = rows.filter((r) => {
          const s = String(r.start_date || '').slice(0, 10);
          const e = String(r.end_date || r.start_date || '').slice(0, 10);
          return s <= target && target <= e;
        });
      }

      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  if (req.method === 'POST') {
    const { start_date, end_date, reason = '' } = req.body || {};
    if (!start_date) {
      return res.status(400).json({ message: 'start_date is required' });
    }

    const startStr = String(start_date).slice(0, 10);
    const endStr = String(end_date || start_date).slice(0, 10);
    if (endStr < startStr) {
      return res.status(400).json({ message: 'end_date cannot be earlier than start_date' });
    }

    try {
      const { data: userRow } = await db
        .from('users')
        .select('email, name, username')
        .eq('id', user.id)
        .single();

      const memberEmail = userRow?.email || null;
      let memberId = null;
      if (memberEmail) {
        const { data: teamRow } = await db
          .from('worship_team_members')
          .select('id')
          .ilike('email', memberEmail)
          .single();
        if (teamRow?.id) memberId = teamRow.id;
      }

      const payload = {
        user_id: user.id,
        member_id: memberId,
        member_email: memberEmail,
        member_name: userRow?.name || userRow?.username || null,
        start_date: startStr,
        end_date: endStr,
        reason: String(reason || '').trim(),
      };

      const { data, error } = await db
        .from('worship_blackout_dates')
        .insert([payload])
        .select()
        .single();

      if (!error) {
        return res.status(201).json(data);
      }

      if (!isMissingTable(error)) throw error;

      const list = await readFallbackList();
      const created = {
        id: `bo-${Date.now()}`,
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
    const id = req.query?.id || req.body?.id;
    if (!id) return res.status(400).json({ message: 'Blackout id is required' });

    try {
      const { data: caller } = await db
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();
      const isLeader = Boolean(caller?.role && LEADER_ROLES.includes(caller.role));

      const { data: existing, error: fetchErr } = await db
        .from('worship_blackout_dates')
        .select('*')
        .eq('id', id)
        .single();

      if (!fetchErr && existing) {
        if (String(existing.user_id) !== String(user.id) && !isLeader) {
          return res.status(403).json({ message: 'Forbidden' });
        }
        const { error: delErr } = await db
          .from('worship_blackout_dates')
          .delete()
          .eq('id', id);
        if (delErr) throw delErr;
        return res.status(200).json({ deleted: true, id });
      }

      if (fetchErr && !isMissingTable(fetchErr) && fetchErr.code !== 'PGRST116') {
        throw fetchErr;
      }

      const list = await readFallbackList();
      const target = list.find((item) => String(item.id) === String(id));
      if (!target) return res.status(404).json({ message: 'Not found' });
      if (String(target.user_id) !== String(user.id) && !isLeader) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      const next = list.filter((item) => String(item.id) !== String(id));
      await writeFallbackList(next);
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
