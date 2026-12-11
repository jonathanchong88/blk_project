import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { encodeQrPayload, formatPassCode } from '../utils/qrPass';

function QrCheckInPass({
  eventId,
  eventTitle,
  eventDate,
  userId,
  memberName,
  memberRole,
  checkedIn = false,
  guestCount = 0,
  registrationStatus = 'confirmed',
}) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState('');

  const payload = encodeQrPayload(eventId, userId);
  const passCode = formatPassCode(userId, eventDate);

  useEffect(() => {
    let active = true;
    if (!payload) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(payload, {
      width: 160,
      margin: 1,
      color: { dark: '#1A1A1A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Failed to generate QR pass:', err);
      });

    return () => {
      active = false;
    };
  }, [payload]);

  if (!eventId || !userId) return null;

  const roleLabel = memberRole
    ? memberRole.charAt(0).toUpperCase() + memberRole.slice(1)
    : t('qr.member_default_role');

  return (
    <section
      className="qr-pass-card"
      aria-label={t('qr.pass_eyebrow')}
      data-testid="qr-checkin-pass"
    >
      <div className="qr-pass-header">
        <span className="qr-pass-eyebrow">{t('qr.pass_eyebrow')}</span>
        <span
          className={`qr-pass-status ${
            checkedIn
              ? 'checked-in'
              : registrationStatus === 'waitlisted'
              ? 'waitlisted'
              : ''
          }`}
        >
          {checkedIn
            ? t('qr.checked_in')
            : registrationStatus === 'waitlisted'
            ? t('qr.waitlisted')
            : t('qr.ready_to_scan')}
        </span>
      </div>

      <div className="qr-pass-box">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`QR Pass ${passCode}`}
            className="qr-pass-img"
          />
        ) : (
          <div className="qr-pass-img" aria-hidden="true" style={{ background: '#1A1A1A', borderRadius: 6 }} />
        )}
        <div className="qr-pass-code">{passCode}</div>
      </div>

      {eventTitle && <div className="qr-pass-event-title">{eventTitle}</div>}
      {eventDate && !Number.isNaN(new Date(eventDate).getTime()) && (
        <div className="qr-pass-event-date" data-testid="qr-pass-event-date">
          {new Date(eventDate).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
          {' • '}
          {new Date(eventDate).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      )}
      <div className="qr-pass-member">
        {memberName || t('qr.member_default_role')} • {roleLabel}
      </div>
      {guestCount > 0 && (
        <div className="qr-pass-party" data-testid="qr-pass-party">
          {t('qr.party_size', { count: 1 + guestCount, guests: guestCount })}
        </div>
      )}
      <p className="qr-pass-hint">{t('qr.instructions')}</p>
    </section>
  );
}

export default QrCheckInPass;
