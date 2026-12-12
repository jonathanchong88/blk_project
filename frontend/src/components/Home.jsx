import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePushNotifications } from '../hooks/usePushNotifications';

function getCountdownLabel(dateString, t) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(dateString);
  const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.round((targetStart - todayStart) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return t('home.next_service_today');
  if (diffDays === 1) return t('home.next_service_tomorrow');
  return t('home.next_service_in_days', { days: diffDays });
}

function Home({ BASE_URL, token }) {
  const { t } = useTranslation();
  const [nextService, setNextService] = useState(null);
  const [news, setNews] = useState([]);
  const [mySchedule, setMySchedule] = useState([]);
  const [rsvpSavingId, setRsvpSavingId] = useState(null);
  const [rsvpError, setRsvpError] = useState('');
  const { permission, subscribeToPush } = usePushNotifications();

  useEffect(() => {
    if (token && permission === 'default') {
      const timer = setTimeout(() => {
        subscribeToPush(token, BASE_URL);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [token, permission, subscribeToPush, BASE_URL]);

  // Fetch nearest upcoming event + latest news
  useEffect(() => {
    let active = true;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    fetch(`${BASE_URL}/api/events`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const upcoming = data
          .filter((ev) => new Date(ev.date) >= todayStart)
          .sort((a, b) => new Date(a.date) - new Date(b.date));
        setNextService(upcoming[0] || null);
      })
      .catch((err) => console.error('Error fetching events:', err));

    fetch(`${BASE_URL}/api/news`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const upcomingNews = data.filter((item) => {
          const effectiveEnd = item.date_to ? new Date(item.date_to) : new Date(item.date_from);
          return effectiveEnd >= todayStart;
        });
        setNews(upcomingNews.slice(0, 5));
      })
      .catch((err) => console.error('Error fetching news:', err));

    return () => {
      active = false;
    };
  }, [BASE_URL, token]);

  // Fetch personal worship schedule when logged in
  useEffect(() => {
    let active = true;
    if (!token) {
      setMySchedule([]);
      return;
    }

    const fetchMySchedule = async () => {
      try {
        const profileRes = await fetch(`${BASE_URL}/api/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!profileRes.ok) return;
        const profile = await profileRes.json();

        const [scheduleRes, eventsRes] = await Promise.all([
          fetch(`${BASE_URL}/api/worship/schedule`),
          fetch(`${BASE_URL}/api/events`),
        ]);

        if (!active || !scheduleRes.ok || !eventsRes.ok) return;
        const [scheduleData, eventsData] = await Promise.all([
          scheduleRes.json(),
          eventsRes.json(),
        ]);

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const memberEmail = (profile.email || profile.username || '').trim().toLowerCase();
        const memberName = (profile.name || '').trim().toLowerCase();
        const assignments = (Array.isArray(scheduleData) ? scheduleData : [])
          .filter((entry) => {
            const entryEmail = (entry.member?.email || '').trim().toLowerCase();
            if (entryEmail && memberEmail && entryEmail === memberEmail) return true;
            const entryName = (entry.member?.name || '').trim().toLowerCase();
            return !entryEmail && memberName && entryName && entryName === memberName;
          })
          .map((entry) => ({
            ...entry,
            rsvp_status: entry.rsvp_status || 'pending',
            event: (Array.isArray(eventsData) ? eventsData : []).find(
              (ev) => String(ev.id) === String(entry.event_id)
            ),
          }))
          .filter((item) => item.event && new Date(item.event.date) >= todayStart)
          .sort((a, b) => new Date(a.event.date) - new Date(b.event.date));

        const uniqueEventIds = [...new Set(assignments.slice(0, 3).map((a) => a.event_id))];
        const detailsMap = {};
        const rehearsalsMap = {};
        await Promise.all(
          uniqueEventIds.map(async (eventId) => {
            try {
              const [dRes, rRes] = await Promise.all([
                fetch(`${BASE_URL}/api/worship/events/${eventId}`, {
                  headers: { Authorization: `Bearer ${token}` },
                }).catch(() => null),
                fetch(`${BASE_URL}/api/worship/rehearsals?event_id=${eventId}`).catch(() => null),
              ]);
              if (dRes?.ok) {
                detailsMap[eventId] = await dRes.json();
              }
              if (rRes?.ok) {
                const slots = await rRes.json();
                rehearsalsMap[eventId] = Array.isArray(slots) ? slots : [];
              }
            } catch {
              // Ignore optional rehearsal details fetch errors
            }
          })
        );

        const enriched = assignments.map((item) => ({
          ...item,
          worshipDetails: detailsMap[item.event_id] || null,
          rehearsalSlots: rehearsalsMap[item.event_id] || [],
        }));

        if (active) setMySchedule(enriched);
      } catch (err) {
        console.error('Error fetching personal schedule:', err);
      }
    };

    fetchMySchedule();
    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  return (
    <div className="home-pwa">
      {/* 1. Next Service Hero Card */}
      <section className="home-pwa-hero" aria-label="Next Service">
        {nextService ? (
          <>
            <div className="home-pwa-hero-top">
              <span className="home-pwa-countdown">
                {getCountdownLabel(nextService.date, t)}
              </span>
              <span className="home-pwa-time">
                {new Date(nextService.date).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <h1 className="home-pwa-hero-title">{nextService.title}</h1>
            <p className="home-pwa-hero-meta">
              {new Date(nextService.date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
              {' • '}
              {nextService.location || 'Main Sanctuary, LCMS Balakong'}
            </p>

            <div className="home-pwa-hero-actions">
              <Link to="/events" className="home-pwa-btn-primary">
                {t('home.checkin_pass_cta')}
              </Link>
              <Link to={`/events/${nextService.id}`} className="home-pwa-btn-secondary">
                {t('home.setlist_cta')}
              </Link>
            </div>
          </>
        ) : (
          <>
            <span className="home-pwa-countdown">{t('home.upcoming_events')}</span>
            <h1 className="home-pwa-hero-title">{t('topbar.brand_title')}</h1>
            <p className="home-pwa-hero-meta">{t('home.no_upcoming_events')}</p>
            <div className="home-pwa-hero-actions">
              <Link to="/events" className="home-pwa-btn-primary">
                {t('nav.events')}
              </Link>
            </div>
          </>
        )}
      </section>

      {/* 2. My Worship Schedule & Serving RSVP Card (when logged in) */}
      {token && (
        <section className="home-pwa-schedule" aria-label={t('home.your_worship_schedule')}>
          <div className="home-pwa-schedule-header">
            <h2>{t('home.your_worship_schedule')}</h2>
            <Link to="/worship/schedule" className="home-pwa-view-all">
              {t('home.view_all_arrow')}
            </Link>
          </div>

          {rsvpError && (
            <p className="home-pwa-rsvp-error" role="alert">
              {rsvpError}
            </p>
          )}

          {mySchedule.length === 0 ? (
            <div className="home-pwa-empty">
              <Link to="/worship/schedule" className="ps-btn-ghost">
                {t('home.your_worship_schedule')} →
              </Link>
            </div>
          ) : mySchedule.slice(0, 3).map((item) => {
            const status = item.rsvp_status || 'pending';
            const statusLabel =
              status === 'confirmed'
                ? t('planner.rsvp_confirmed')
                : status === 'declined'
                  ? t('planner.rsvp_declined')
                  : t('home.awaiting_rsvp');
            const rehearsalDate = item.worshipDetails?.rehearsal_date;
            const rehearsalNotes = item.worshipDetails?.rehearsal_notes;

            const handleServingRsvp = async (nextStatus) => {
              setRsvpSavingId(item.id);
              setRsvpError('');
              try {
                const res = await fetch(`${BASE_URL}/api/worship/schedule`, {
                  method: 'PUT',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                  },
                  body: JSON.stringify({ id: item.id, rsvp_status: nextStatus }),
                });
                if (!res.ok) {
                  setRsvpError(t('home.rsvp_error'));
                  return;
                }
                const updated = await res.json();
                setMySchedule((prev) =>
                  prev.map((row) =>
                    row.id === item.id
                      ? { ...row, rsvp_status: updated.rsvp_status || nextStatus }
                      : row
                  )
                );
              } catch {
                setRsvpError(t('home.rsvp_error'));
              } finally {
                setRsvpSavingId(null);
              }
            };

            return (
              <div key={item.id} className="home-pwa-rsvp-card">
                <div className="home-pwa-rsvp-top">
                  <div style={{ minWidth: 0 }}>
                    <div className="home-pwa-rsvp-title">{item.event.title}</div>
                    <div className="home-pwa-rsvp-meta">
                      <span className="home-pwa-role-badge">{item.role?.name || 'Worship'}</span>{' '}
                      •{' '}
                      {new Date(item.event.date).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                      {rehearsalDate && (
                        <>
                          {' '}
                          ({t('planner.rehearsal_label')}{' '}
                          {new Date(rehearsalDate).toLocaleString('en-US', {
                            weekday: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                          )
                        </>
                      )}
                    </div>
                  </div>
                  <span className={`home-pwa-rsvp-pill ${status}`}>{statusLabel}</span>
                </div>

                {rehearsalNotes && (
                  <div className="home-pwa-rehearsal-notes">
                    <strong>{t('home.rehearsal_notes_label')}:</strong> {rehearsalNotes}
                  </div>
                )}

                {Array.isArray(item.rehearsalSlots) && item.rehearsalSlots.length > 0 && (
                  <div className="home-pwa-rehearsal-slots" data-testid={`home-rehearsal-slots-${item.event_id}`}>
                    {item.rehearsalSlots.map((slot) => (
                      <div key={slot.id} className="home-pwa-rehearsal-slot-pill">
                        <strong>{t('planner.rehearsal_label')}:</strong> {slot.rehearsal_date}
                        {slot.start_time ? ` ${slot.start_time}${slot.end_time ? `–${slot.end_time}` : ''}` : ''}
                        {slot.location ? ` • ${slot.location}` : ''}
                        {slot.notes ? ` (${slot.notes})` : ''}
                      </div>
                    ))}
                  </div>
                )}

                <div className="home-pwa-rsvp-actions">
                  <button
                    type="button"
                    className={`home-pwa-rsvp-accept ${status === 'confirmed' ? 'active' : ''}`}
                    disabled={rsvpSavingId === item.id}
                    onClick={() => handleServingRsvp('confirmed')}
                  >
                    ✓ {t('home.confirm_serving')}
                  </button>
                  <button
                    type="button"
                    className={`home-pwa-rsvp-decline ${status === 'declined' ? 'active' : ''}`}
                    disabled={rsvpSavingId === item.id}
                    onClick={() => handleServingRsvp('declined')}
                  >
                    ✕ {t('home.decline_serving')}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 3. Latest News Feed */}
      <section aria-label={t('home.latest_news')}>
        <div className="home-pwa-section-head">
          <h2>{t('home.latest_news')}</h2>
          <Link to="/news" className="home-pwa-view-all">
            {t('home.view_all_arrow')}
          </Link>
        </div>

        {news.length === 0 ? (
          <div className="teaching-card" style={{ textAlign: 'center', color: 'var(--ps-text-muted)', fontSize: '13px' }}>
            {t('home.no_news')}
          </div>
        ) : (
          <div className="home-pwa-news-list">
            {news.map((item) => {
              const dateRange = item.date_from
                ? `${new Date(item.date_from).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}${
                    item.date_to
                      ? ` – ${new Date(item.date_to).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}`
                      : ''
                  }`
                : '';

              return (
                <Link
                  key={item.id}
                  to={`/news/${item.id}`}
                  className="home-pwa-news-card"
                >
                  <div className="home-pwa-news-top">
                    <span className="home-pwa-news-title">{item.title}</span>
                    <span className="home-pwa-news-pill">{t('home.news_badge')}</span>
                  </div>
                  <p className="home-pwa-news-meta">
                    {dateRange}
                    {item.description ? ` • ${item.description}` : ''}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default Home;
