const SHARP_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_TO_SHARP = {
  Db: 'C#',
  Eb: 'D#',
  Fb: 'E',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
  Cb: 'B',
  'E#': 'F',
  'B#': 'C',
};

function transposeNote(note, semitones) {
  if (!note) return note;
  const normalized = FLAT_TO_SHARP[note] || note;
  const idx = SHARP_SCALE.indexOf(normalized);
  if (idx === -1) return note;
  const targetIdx = ((idx + semitones) % 12 + 12) % 12;
  return SHARP_SCALE[targetIdx];
}

export function transposeChord(chord, semitones = 0) {
  if (!chord || semitones === 0) return chord;
  const trimmed = String(chord).trim();
  const match = trimmed.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!match) return chord;

  const [, root, quality = '', bass] = match;
  const nextRoot = transposeNote(root, semitones);
  const nextBass = bass ? `/${transposeNote(bass, semitones)}` : '';
  return `${nextRoot}${quality}${nextBass}`;
}

export function transposeLyrics(lyricsText, semitones = 0) {
  if (!lyricsText || semitones === 0) return lyricsText || '';
  return String(lyricsText).replace(/\[([A-G][#b]?[^\]]*)\]/g, (full, inner) => {
    const transposed = transposeChord(inner, semitones);
    return `[${transposed}]`;
  });
}

export function formatKeyOffset(semitones) {
  if (!semitones) return '0';
  return semitones > 0 ? `+${semitones}` : `${semitones}`;
}
