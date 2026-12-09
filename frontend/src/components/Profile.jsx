import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  BellOff,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Edit3,
  Globe,
  History,
  Music,
  QrCode,
} from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications';
import QrCheckInPassModal from './QrCheckInPassModal';

function formatEventDate(dateStr, locale) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function Profile({ token, BASE_URL }) {
  const { t, i18n } = useTranslation();
  const [profile, setProfile] = useState(null);
  const [upcomingRsvps, setUpcomingRsvps] = useState([]);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [worshipRoster, setWorshipRoster] = useState([]);
  const [rsvpSavingId, setRsvpSavingId] = useState(null);
  const [rsvpError, setRsvpError] = useState('');
  const [qrModalEvent, setQrModalEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const {
    permission,
    isSubscribed,
    pushStatus,
    pushError,
    subscribeToPush,
    unsubscribeFromPush,
  } = usePushNotifications();
  const [notifLoading, setNotifLoading] = useState(false);

  const currentLang = (i18n.language || 'en').startsWith('zh') ? 'zh' : 'en';

  const handleEnableNotifications = async () => {
    setNotifLoading(true);
    await subscribeToPush(token, BASE_URL);
    setNotifLoading(false);
  };

  const handleDisableNotifications = async () => {
    setNotifLoading(true);
    await unsubscribeFromPush(token, BASE_URL);
    setNotifLoading(false);
  };

  useEffect(() => {
    let active = true;
    const fetchProfileAndActivity = async () => {
      setLoading(true);
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [profileRes, scheduleRes, eventsRes] = await Promise.all([
          fetch(`${BASE_URL}/api/profile?include=activity`, { headers }),
          fetch(`${BASE_URL}/api/worship/schedule`).catch(() => null),
          fetch(`${BASE_URL}/api/events`).catch(() => null),
        ]);

        if (!active) return;

        if (profileRes.ok) {
          const data = await profileRes.json();
          setProfile(data);
          setUpcomingRsvps(Array.isArray(data.upcoming_rsvps) ? data.upcoming_rsvps : []);
          setAttendanceHistory(Array.isArray(data.attendance_history) ? data.attendance_history : []);

          const memberEmail = (data.email || data.username || '').toLowerCase();
          if (scheduleRes?.ok && eventsRes?.ok && memberEmail) {
            const [scheduleData, eventsData] = await Promise.all([
              scheduleRes.json(),
              eventsRes.json(),
            ]);
            if (!active) return;
            const todayStart = new Date();
            todayStart.setHours(0, 0, 0, 0);
            const eventsList = Array.isArray(eventsData) ? eventsData : [];
            const assignments = (Array.isArray(scheduleData) ? scheduleData : [])
              .filter(
                (entry) =>
                  entry.member?.email &&
                  entry.member.email.toLowerCase() === memberEmail
              )
              .map((entry) => ({
                ...entry,
                rsvp_status: entry.rsvp_status || 'pending',
                event: eventsList.find((ev) => String(ev.id) === String(entry.event_id)),
              }))
              .filter((item) => item.event && new Date(item.event.date) >= todayStart)
              .sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
            setWorshipRoster(assignments);
          }
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProfileAndActivity();
    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  const handleAvatarClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setUploadError('');
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const uploadResponse = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ image: reader.result, filename: file.name, folder: 'profile' }),
        });

        if (!uploadResponse.ok) throw new Error('Upload failed');
        const uploadData = await uploadResponse.json();
        const newAvatarUrl = uploadData.url;

        const profileResponse = await fetch(`${BASE_URL}/api/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...profile, avatar_url: newAvatarUrl }),
        });

        if (profileResponse.ok) {
          setProfile((prev) => ({ ...prev, avatar_url: newAvatarUrl }));
        } else {
          throw new Error('Failed to update profile');
        }
      } catch (error) {
        console.error(error);
        setUploadError(t('profile.upload_error'));
      } finally {
        setUploading(false);
      }
    };
  };

  const handleWorshipRsvp = async (itemId, nextStatus) => {
    setRsvpSavingId(itemId);
    setRsvpError('');
    try {
      const res = await fetch(`${BASE_URL}/api/worship/schedule`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: itemId, rsvp_status: nextStatus }),
      });
      if (!res.ok) {
        setRsvpError(t('home.rsvp_error'));
        return;
      }
      const updated = await res.json();
      setWorshipRoster((prev) =>
        prev.map((row) =>
          row.id === itemId ? { ...row, rsvp_status: updated.rsvp_status || nextStatus } : row
        )
      );
    } catch {
      setRsvpError(t('home.rsvp_error'));
    } finally {
      setRsvpSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="ps-profile-page">
        <div className="ps-profile-card">{t('profile.loading')}</div>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="ps-profile-page">
        <div className="ps-profile-card">{t('profile.load_error')}</div>
      </div>
    );
  }

  const displayName = profile.name || profile.username || 'Member';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="ps-profile-page">
      {/* Identity Hero Card */}
      <section className="ps-profile-hero-card">
        <div className="ps-profile-hero-top">
          <div className="ps-profile-avatar-wrap" onClick={handleAvatarClick} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleAvatarClick(); }} aria-label={t('profile.change_photo')}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              style={{ display: 'none' }}
              accept="image/*"
            />
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={displayName} className="ps-profile-avatar-img" />
            ) : (
              <div className="ps-profile-avatar-fallback">{initial}</div>
            )}
            <span className="ps-profile-avatar-badge" title={uploading ? t('profile.uploading') : t('profile.change_photo')}>
              <Camera size={13} aria-hidden="true" />
            </span>
          </div>

          <div className="ps-profile-identity">
            <h1 className="ps-profile-name">{displayName}</h1>
            {profile.username && <div className="ps-profile-username">@{profile.username}</div>}
            {profile.role && (
              <span className="ps-profile-role-pill">
                {profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}
              </span>
            )}
          </div>

          <button
            type="button"
            className="ps-profile-edit-btn"
            onClick={() => navigate('/profile/edit')}
            aria-label={t('profile.edit_profile')}
          >
            <Edit3 size={16} aria-hidden="true" />
            <span>{t('profile.edit_profile')}</span>
          </button>
        </div>

        {uploadError && (
          <div className="ps-profile-alert error" role="alert">
            {uploadError}
          </div>
        )}

        <div className="ps-profile-meta-grid">
          <div className="ps-profile-meta-item">
            <span className="ps-profile-meta-label">{t('profile.phone')}</span>
            <span className="ps-profile-meta-val">{profile.phone || t('profile.not_set')}</span>
          </div>
          <div className="ps-profile-meta-item">
            <span className="ps-profile-meta-label">{t('profile.age')}</span>
            <span className="ps-profile-meta-val">{profile.age || t('profile.not_set')}</span>
          </div>
          <div className="ps-profile-meta-item full">
            <span className="ps-profile-meta-label">{t('profile.address')}</span>
            <span className="ps-profile-meta-val">{profile.address || t('profile.not_set')}</span>
          </div>
        </div>
      </section>

      {/* My Activity Hub */}
      <section className="ps-profile-card" aria-label={t('profile.activity_hub_title')}>
        <h2 className="ps-profile-section-title">
          <CalendarCheck size={18} aria-hidden="true" />
          <span>{t('profile.upcoming_rsvps')}</span>
        </h2>

        {upcomingRsvps.length === 0 ? (
          <div className="ps-profile-empty">
            <p>{t('profile.no_upcoming_rsvps')}</p>
            <Link to="/events" className="ps-profile-link-btn">
              {t('profile.browse_events')}
            </Link>
          </div>
        ) : (
          <div className="ps-profile-list">
            {upcomingRsvps.map((ev) => (
              <div key={ev.id} className="ps-profile-row-card">
                <div className="ps-profile-row-main">
                  <div className="ps-profile-row-title">{ev.title}</div>
                  <div className="ps-profile-row-sub">
                    {formatEventDate(ev.date, currentLang)}
                    {ev.location ? ` • ${ev.location}` : ''}
                  </div>
                  <span className={`ps-profile-status-pill ${ev.checked_in ? 'checked' : 'rsvp'}`}>
                    {ev.checked_in ? t('profile.checked_in_badge') : t('profile.rsvp_badge')}
                  </span>
                </div>
                <button
                  type="button"
                  className="ps-profile-qr-btn"
                  onClick={() => setQrModalEvent(ev)}
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>{t('profile.show_qr_pass')}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Worship Serving Roster */}
      {worshipRoster.length > 0 && (
        <section className="ps-profile-card" aria-label={t('profile.worship_roster')}>
          <h2 className="ps-profile-section-title">
            <Music size={18} aria-hidden="true" />
            <span>{t('profile.worship_roster')}</span>
          </h2>

          {rsvpError && (
            <div className="ps-profile-alert error" role="alert">
              {rsvpError}
            </div>
          )}

          <div className="ps-profile-list">
            {worshipRoster.map((item) => {
              const status = item.rsvp_status || 'pending';
              const statusLabel =
                status === 'confirmed'
                  ? t('planner.rsvp_confirmed')
                  : status === 'declined'
                    ? t('planner.rsvp_declined')
                    : t('home.awaiting_rsvp');

              return (
                <div key={item.id} className="ps-profile-worship-item">
                  <div className="home-pwa-rsvp-top">
                    <div style={{ minWidth: 0 }}>
                      <div className="home-pwa-rsvp-title">{item.event.title}</div>
                      <div className="home-pwa-rsvp-meta">
                        <span className="home-pwa-role-badge">{item.role?.name || 'Worship'}</span>{' '}
                        • {formatEventDate(item.event.date, currentLang)}
                      </div>
                    </div>
                    <span className={`home-pwa-rsvp-pill ${status}`}>{statusLabel}</span>
                  </div>
                  <div className="home-pwa-rsvp-actions">
                    <button
                      type="button"
                      className={`home-pwa-rsvp-accept ${status === 'confirmed' ? 'active' : ''}`}
                      disabled={rsvpSavingId === item.id}
                      onClick={() => handleWorshipRsvp(item.id, 'confirmed')}
                    >
                      ✓ {t('home.confirm_serving')}
                    </button>
                    <button
                      type="button"
                      className={`home-pwa-rsvp-decline ${status === 'declined' ? 'active' : ''}`}
                      disabled={rsvpSavingId === item.id}
                      onClick={() => handleWorshipRsvp(item.id, 'declined')}
                    >
                      ✕ {t('home.decline_serving')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* My Attendance History */}
      <section className="ps-profile-card" aria-label={t('profile.attendance_history')}>
        <h2 className="ps-profile-section-title">
          <History size={18} aria-hidden="true" />
          <span>{t('profile.attendance_history')}</span>
        </h2>

        {attendanceHistory.length === 0 ? (
          <p className="ps-profile-muted">{t('profile.no_attendance')}</p>
        ) : (
          <div className="ps-profile-list">
            {attendanceHistory.slice(0, 8).map((ev) => (
              <div key={ev.id} className="ps-profile-history-row">
                <div>
                  <div className="ps-profile-row-title">{ev.title}</div>
                  <div className="ps-profile-row-sub">{formatEventDate(ev.date, currentLang)}</div>
                </div>
                <span className={`ps-profile-status-pill ${ev.checked_in ? 'checked' : 'past'}`}>
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>
                    {ev.checked_in ? t('profile.checked_in_badge') : t('profile.attended_badge')}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notification & Language Preferences */}
      <section className="ps-profile-card" aria-label={t('profile.preferences_title')}>
        <h2 className="ps-profile-section-title">
          <Bell size={18} aria-hidden="true" />
          <span>{t('profile.preferences_title')}</span>
        </h2>

        <div className="ps-profile-pref-row">
          <div className="ps-profile-pref-info">
            <span className="ps-profile-pref-label">{t('profile.push_label')}</span>
            {isSubscribed && (
              <span className="ps-profile-status-pill checked">{t('profile.push_subscribed')}</span>
            )}
          </div>
          {isSubscribed ? (
            <button
              type="button"
              className="ps-profile-outline-btn"
              onClick={handleDisableNotifications}
              disabled={notifLoading}
            >
              <BellOff size={14} aria-hidden="true" />
              <span>{notifLoading ? t('profile.push_enabling') : t('profile.push_unsubscribe')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="ps-profile-primary-btn"
              onClick={handleEnableNotifications}
              disabled={notifLoading}
            >
              <Bell size={14} aria-hidden="true" />
              <span>
                {notifLoading
                  ? t('profile.push_enabling')
                  : permission === 'granted'
                    ? t('profile.push_sync')
                    : t('profile.push_enable')}
              </span>
            </button>
          )}
        </div>

        {pushStatus === 'denied' && (
          <p className="ps-profile-hint warn">{t('profile.push_denied')}</p>
        )}
        {pushStatus === 'ios_a2hs' && (
          <p className="ps-profile-hint">{t('profile.push_ios_a2hs')}</p>
        )}
        {pushStatus === 'unsupported' && (
          <p className="ps-profile-hint">{t('profile.push_unsupported')}</p>
        )}
        {pushError && <p className="ps-profile-hint warn">{pushError}</p>}

        <div className="ps-profile-pref-row" style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #eef0f4' }}>
          <div className="ps-profile-pref-info">
            <Globe size={15} aria-hidden="true" />
            <span className="ps-profile-pref-label">{t('profile.language_label')}</span>
          </div>
          <div className="ps-profile-lang-group" role="group" aria-label={t('profile.language_label')}>
            <button
              type="button"
              className={`ps-profile-lang-pill ${currentLang === 'en' ? 'active' : ''}`}
              onClick={() => i18n.changeLanguage('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={`ps-profile-lang-pill ${currentLang === 'zh' ? 'active' : ''}`}
              onClick={() => i18n.changeLanguage('zh')}
            >
              中文
            </button>
          </div>
        </div>
      </section>

      <QrCheckInPassModal
        isOpen={Boolean(qrModalEvent)}
        onClose={() => setQrModalEvent(null)}
        eventId={qrModalEvent?.id}
        eventTitle={qrModalEvent?.title}
        eventDate={qrModalEvent?.date}
        userId={profile.id}
        memberName={displayName}
        memberRole={profile.role}
        checkedIn={Boolean(qrModalEvent?.checked_in)}
      />
    </div>
  );
}

export default Profile;
