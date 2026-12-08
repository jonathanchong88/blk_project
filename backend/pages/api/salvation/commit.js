const db = require('../../../db');

const SETTINGS_KEY = 'ps_connect_crm_meta';

const VALID_CARD_TYPES = new Set([
  'salvation',
  'prayer',
  'cell_group',
  'serve',
  'pastor',
]);

const DEFAULT_DECISION_BY_TYPE = {
  salvation: 'I followed Jesus today',
  prayer: 'Prayer Request',
  cell_group: 'Join a Cell Group',
  serve: 'Serve in Worship & Media',
  pastor: 'Message a Pastor',
};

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
  if (req.method !== 'POST') return res.status(405).end();

  const {
    first_name,
    last_name,
    email,
    phone = '',
    decision_type,
    card_type = 'salvation',
    notes = '',
  } = req.body || {};

  const normalizedType = VALID_CARD_TYPES.has(card_type) ? card_type : 'salvation';
  const resolvedDecision =
    (decision_type && String(decision_type).trim()) ||
    DEFAULT_DECISION_BY_TYPE[normalizedType];

  if (
    !first_name ||
    !String(first_name).trim() ||
    !last_name ||
    !String(last_name).trim() ||
    !email ||
    !String(email).trim() ||
    !resolvedDecision
  ) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const { data: inserted, error } = await db
      .from('salvation_commitments')
      .insert({
        first_name: String(first_name).trim(),
        last_name: String(last_name).trim(),
        email: String(email).trim(),
        phone: phone ? String(phone).trim() : '',
        decision_type: resolvedDecision,
      })
      .select()
      .single();

    if (error) throw error;

    const now = new Date().toISOString();
    const cardMeta = {
      card_type: normalizedType,
      notes: notes ? String(notes).trim() : '',
      status: 'new',
      assigned_to: '',
      assigned_name: '',
      pastoral_notes: '',
      updated_at: now,
    };

    if (inserted?.id != null) {
      try {
        const metaMap = await readMetaMap();
        metaMap[String(inserted.id)] = cardMeta;
        await writeMetaMap(metaMap);
      } catch (metaErr) {
        console.error('Failed to persist connect card metadata:', metaErr);
      }
    }

    return res.status(201).json({
      message: 'Commitment recorded successfully',
      card: { ...(inserted || {}), ...cardMeta },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}