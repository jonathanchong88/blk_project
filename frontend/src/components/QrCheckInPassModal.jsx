import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import QrCheckInPass from './QrCheckInPass';

function QrCheckInPassModal({
  isOpen,
  onClose,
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !eventId || !userId) return null;

  return (
    <div
      className="qr-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('qr.pass_eyebrow')}
      onClick={onClose}
    >
      <div
        className="qr-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="qr-modal-close"
          onClick={onClose}
          aria-label={t('qr.close_modal')}
        >
          <X size={18} aria-hidden="true" />
        </button>

        <QrCheckInPass
          eventId={eventId}
          eventTitle={eventTitle}
          eventDate={eventDate}
          userId={userId}
          memberName={memberName}
          memberRole={memberRole}
          checkedIn={checkedIn}
          guestCount={guestCount}
          registrationStatus={registrationStatus}
        />
      </div>
    </div>
  );
}

export default QrCheckInPassModal;
