function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function slugifyEventTitle(title) {
  return String(title || 'event')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'event';
}

export function buildAttendanceCsv(event, attendees = []) {
  const headers = [
    'Event',
    'Event Date',
    'Member ID',
    'Name',
    'Username',
    'Phone',
    'Guest Count',
    'Registration Status',
    'Status',
  ];
  const eventTitle = event?.title || 'Event';
  const eventDate = event?.date ? new Date(event.date).toISOString().slice(0, 10) : '';

  const rows = (Array.isArray(attendees) ? attendees : []).map((member) => [
    eventTitle,
    eventDate,
    member.id ?? '',
    member.name || '',
    member.username || '',
    member.phone || '',
    Math.max(0, Number(member.guest_count) || 0),
    member.registration_status || 'confirmed',
    member.checked_in ? 'Checked In' : 'Not Arrived',
  ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildAttendanceFilename(event) {
  const slug = slugifyEventTitle(event?.title);
  const datePart = event?.date
    ? new Date(event.date).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  return `attendance-${slug}-${datePart}.csv`;
}

export function downloadCsv(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
