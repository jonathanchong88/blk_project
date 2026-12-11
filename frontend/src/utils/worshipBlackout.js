/**
 * Returns the first blackout entry matching `member` on `eventDateStr` (YYYY-MM-DD),
 * or null when the member has no conflicting blackout.
 */
export function findBlackoutConflict(blackouts, member, eventDateStr) {
  if (!Array.isArray(blackouts) || !member || !eventDateStr) return null;
  const targetDate = String(eventDateStr).slice(0, 10);
  if (!targetDate) return null;

  const memberId = member.id != null ? String(member.id) : null;
  const memberEmail = member.email ? member.email.toLowerCase() : null;

  return (
    blackouts.find((bo) => {
      const idMatch = memberId && bo.member_id != null && String(bo.member_id) === memberId;
      const emailMatch =
        memberEmail && bo.member_email && bo.member_email.toLowerCase() === memberEmail;
      if (!idMatch && !emailMatch) return false;

      const start = String(bo.start_date || '').slice(0, 10);
      const end = String(bo.end_date || bo.start_date || '').slice(0, 10);
      return start <= targetDate && targetDate <= end;
    }) || null
  );
}
