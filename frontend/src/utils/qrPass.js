/**
 * Canonical QR Pass helpers shared between Client PWA Check-In Pass
 * and Studio Browser QR Check-In Scanner.
 */

export function formatPassCode(userId, eventDate) {
  const year = eventDate ? new Date(eventDate).getFullYear() : new Date().getFullYear();
  const safeYear = Number.isNaN(year) ? new Date().getFullYear() : year;
  const raw = String(userId ?? '').replace(/[^a-zA-Z0-9]/g, '');
  const suffix = raw.length <= 4 ? raw.padStart(4, '0') : raw.slice(-4).toUpperCase();
  return `BLK-${safeYear}-${suffix}`;
}

export function encodeQrPayload(eventId, userId) {
  if (eventId === undefined || eventId === null || userId === undefined || userId === null) {
    return '';
  }
  return `PS:${String(eventId).trim()}:${String(userId).trim()}`;
}

export function parseQrPayload(rawValue) {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const match = /^PS:([^:\s]+):([^:\s]+)$/i.exec(trimmed);
  if (!match) return null;

  return {
    eventId: match[1],
    userId: match[2],
  };
}
