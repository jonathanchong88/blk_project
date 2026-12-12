const supabase = require('../../../db');
const { authenticateToken } = require('../../../middleware/auth');

function isMissingTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /user_sermon_notes/i.test(error.message || '')
  );
}

function getSettingsKey(userId) {
  return `ps_user_sermon_notes_${userId}`;
}

async function readFallbackState(userId) {
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key_name', getSettingsKey(userId))
    .single();

  if (error || !data?.value || typeof data.value !== 'object') {
    return { notes: {}, bookmarks: [] };
  }

  return {
    notes: data.value.notes && typeof data.value.notes === 'object' ? data.value.notes : {},
    bookmarks: Array.isArray(data.value.bookmarks) ? data.value.bookmarks.map(String) : [],
  };
}

async function writeFallbackState(userId, state) {
  await supabase.from('site_settings').upsert(
    {
      key_name: getSettingsKey(userId),
      value: {
        notes: state.notes || {},
        bookmarks: Array.isArray(state.bookmarks) ? state.bookmarks.map(String) : [],
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key_name' }
  );
}

export default async function handler(req, res) {
  const user = await authenticateToken(req);
  if (!user) return res.status(401).json({ message: 'Unauthorized' });

  if (req.method === 'GET') {
    try {
      const { data, error } = await supabase
        .from('user_sermon_notes')
        .select('teaching_id, note, bookmarks')
        .eq('user_id', user.id);

      if (!error && Array.isArray(data)) {
        const notes = {};
        let bookmarks = [];
        for (const row of data) {
          if (row.teaching_id) {
            notes[String(row.teaching_id)] = row.note || '';
          }
          if (Array.isArray(row.bookmarks)) {
            bookmarks = row.bookmarks.map(String);
          }
        }
        return res.status(200).json({ notes, bookmarks });
      }

      if (error && !isMissingTable(error)) {
        throw error;
      }

      const fallback = await readFallbackState(user.id);
      return res.status(200).json(fallback);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    const { teaching_id, note, bookmarks } = req.body || {};
    const now = new Date().toISOString();

    try {
      // Try dedicated user_sermon_notes table first
      if (teaching_id !== undefined) {
        const { error } = await supabase.from('user_sermon_notes').upsert(
          {
            user_id: user.id,
            teaching_id: String(teaching_id),
            note: String(note ?? ''),
            updated_at: now,
          },
          { onConflict: 'user_id,teaching_id' }
        );

        if (!error) {
          if (Array.isArray(bookmarks)) {
            await supabase.from('user_sermon_notes').upsert(
              {
                user_id: user.id,
                teaching_id: '__bookmarks__',
                note: '',
                bookmarks: bookmarks.map(String),
                updated_at: now,
              },
              { onConflict: 'user_id,teaching_id' }
            );
          }
          return res.status(200).json({ synced: true, updated_at: now });
        }

        if (!isMissingTable(error)) {
          throw error;
        }
      } else if (Array.isArray(bookmarks)) {
        const { error } = await supabase.from('user_sermon_notes').upsert(
          {
            user_id: user.id,
            teaching_id: '__bookmarks__',
            note: '',
            bookmarks: bookmarks.map(String),
            updated_at: now,
          },
          { onConflict: 'user_id,teaching_id' }
        );

        if (!error) {
          return res.status(200).json({ synced: true, updated_at: now });
        }

        if (!isMissingTable(error)) {
          throw error;
        }
      }

      // Fallback to site_settings per-user JSON document
      const current = await readFallbackState(user.id);
      const next = {
        notes: { ...current.notes },
        bookmarks: Array.isArray(bookmarks) ? bookmarks.map(String) : current.bookmarks,
      };
      if (teaching_id !== undefined) {
        next.notes[String(teaching_id)] = String(note ?? '');
      }
      await writeFallbackState(user.id, next);
      return res.status(200).json({ synced: true, updated_at: now, ...next });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
