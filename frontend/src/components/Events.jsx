import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';
import QrCheckInPass from './QrCheckInPass';
import QrCheckInPassModal from './QrCheckInPassModal';

function Events({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [allEvents, setAllEvents] = useState([]);
  const [activeTab, setActiveTab] = useState('upcoming');
  const [profile, setProfile] = useState(null);
  const [userLikes, setUserLikes] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [rsvpBusyId, setRsvpBusyId] = useState(null);
  const [modalEvent, setModalEvent] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchEvents();
  }, [token, BASE_URL]);

  useEffect(() => {
    if (token) {
      fetch(`${BASE_URL}/api/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) setProfile(data);
        })
        .catch((err) => console.error('Error fetching profile:', err));
    } else {
      setProfile(null);
    }
  }, [token, BASE_URL]);

  useEffect(() => {
    if (token) {
      const fetchUserLikes = async () => {
        try {
          const response = await fetch(`${BASE_URL}/api/likes`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (response.ok) {
            const data = await response.json();
            setUserLikes(new Set(data));
          }
        } catch (error) {
          console.error('Error fetching likes:', error);
        }
      };
      fetchUserLikes();
    } else {
      setUserLikes(new Set());
    }
  }, [token, BASE_URL]);

  const fetchEvents = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await fetch(`${BASE_URL}/api/events`, { headers });
      if (response.ok) {
        const data = await response.json();
        setAllEvents(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching events:', error);
    }
  };

  const handleRsvpToggle = async (e, event) => {
    e.stopPropagation();
    if (!token) {
      alert(t('events.login_to_rsvp'));
      navigate('/login');
      return;
    }

    const wasAttending = Boolean(event.is_attending);
    setRsvpBusyId(event.id);

    setAllEvents((prev) =>
      prev.map((ev) =>
        ev.id === event.id
          ? {
              ...ev,
              is_attending: !wasAttending,
              attendees_count: Math.max(0, (ev.attendees_count || 0) + (wasAttending ? -1 : 1)),
            }
          : ev
      )
    );

    try {
      const res = await fetch(`${BASE_URL}/api/attendees`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ event_id: event.id }),
      });

      if (!res.ok) {
        throw new Error('Failed to update RSVP');
      }

      if (!wasAttending) {
        setModalEvent({ ...event, is_attending: true });
      } else if (modalEvent && modalEvent.id === event.id) {
        setModalEvent(null);
      }
    } catch (error) {
      console.error('Error toggling RSVP:', error);
      // Revert optimistic update
      setAllEvents((prev) =>
        prev.map((ev) =>
          ev.id === event.id
            ? {
                ...ev,
                is_attending: wasAttending,
                attendees_count: Math.max(0, (ev.attendees_count || 0) + (wasAttending ? 1 : -1)),
              }
            : ev
        )
      );
    } finally {
      setRsvpBusyId(null);
    }
  };

  const toggleLike = async (e, eventId) => {
    e.stopPropagation();
    if (!token) {
      alert(t('home.alert.login_to_like'));
      return;
    }

    const isLiked = userLikes.has(eventId);
    const newLikes = new Set(userLikes);
    if (isLiked) newLikes.delete(eventId);
    else newLikes.add(eventId);
    setUserLikes(newLikes);

    setAllEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, likes_count: (ev.likes_count || 0) + (isLiked ? -1 : 1) } : ev
      )
    );

    try {
      await fetch(`${BASE_URL}/api/likes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ event_id: eventId }),
      });
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const upcomingEvents = allEvents.filter((ev) => new Date(ev.date) >= todayStart);
  const pastEvents = allEvents
    .filter((ev) => new Date(ev.date) < todayStart)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const myRsvpEvents = upcomingEvents.filter((ev) => ev.is_attending);

  const tabEvents =
    activeTab === 'rsvps'
      ? myRsvpEvents
      : activeTab === 'past'
      ? pastEvents
      : upcomingEvents;

  const filteredEvents = tabEvents.filter((ev) =>
    (ev.title || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const featuredPassEvent = token && profile?.id ? myRsvpEvents[0] || null : null;
  const userRole = profile?.role || null;

  return (
    <div className="events-container">
      <div className="events-header" style={{ marginBottom: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900 }}>
          {t('nav.events')}
        </h2>
        {token && ['admin', 'editor', 'developer'].includes(userRole) && (
          <button
            type="button"
            className="ps-rsvp-btn"
            onClick={() => navigate('/events/create')}
          >
            + {t('sidebar.events')}
          </button>
        )}
      </div>

      <div className="ps-events-pills" role="tablist" aria-label="Event filters">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'upcoming'}
          className={`ps-pill-btn ${activeTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setActiveTab('upcoming')}
        >
          {t('events.tab_upcoming')} ({upcomingEvents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rsvps'}
          className={`ps-pill-btn rsvp-pill ${activeTab === 'rsvps' ? 'active' : ''}`}
          onClick={() => setActiveTab('rsvps')}
        >
          {t('events.tab_my_rsvps')} ({myRsvpEvents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'past'}
          className={`ps-pill-btn ${activeTab === 'past' ? 'active' : ''}`}
          onClick={() => setActiveTab('past')}
        >
          {t('events.tab_past')}
        </button>
      </div>

      <div style={{ marginBottom: '14px' }}>
        <input
          type="text"
          placeholder="Search events / 搜索活动"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '9px 12px',
            borderRadius: '10px',
            border: '1px solid var(--ps-border)',
            boxSizing: 'border-box',
            marginRight: 0,
            fontSize: '13px',
          }}
        />
      </div>

      {activeTab !== 'past' && featuredPassEvent && (
        <QrCheckInPass
          eventId={featuredPassEvent.id}
          eventTitle={featuredPassEvent.title}
          eventDate={featuredPassEvent.date}
          userId={profile.id}
          memberName={profile.full_name || profile.name || profile.username}
          memberRole={profile.role}
          checkedIn={Boolean(featuredPassEvent.checked_in)}
        />
      )}

      {filteredEvents.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--ps-text-muted)', fontSize: '0.95rem' }}>
          {activeTab === 'rsvps'
            ? t('events.empty_rsvps')
            : activeTab === 'past'
            ? t('events.empty_past')
            : t('events.empty_upcoming')}
        </div>
      ) : (
        filteredEvents.map((event) => {
          const eventDate = new Date(event.date);
          const dateBadge = `${eventDate.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })} • ${eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
          const isPast = eventDate < todayStart;

          return (
            <article
              key={event.id}
              className="ps-event-card"
              onClick={() => navigate(`/events/${event.id}`)}
            >
              <div className="ps-event-card-top">
                <span className="ps-date-badge">{dateBadge}</span>
                {!isPast &&
                  (event.is_attending ? (
                    <button
                      type="button"
                      className="ps-going-badge"
                      disabled={rsvpBusyId === event.id}
                      onClick={(e) => handleRsvpToggle(e, event)}
                    >
                      {t('events.going')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ps-rsvp-btn"
                      disabled={rsvpBusyId === event.id}
                      onClick={(e) => handleRsvpToggle(e, event)}
                    >
                      {t('events.rsvp_cta')}
                    </button>
                  ))}
              </div>

              <h3 className="ps-event-card-title">{event.title}</h3>
              <p className="ps-event-card-meta">
                {event.location || 'LCMS Balakong'} •{' '}
                {t('events.attending_count', { count: event.attendees_count || 0 })}
              </p>

              <div className="ps-event-card-footer">
                <button
                  type="button"
                  className={`icon-btn like-icon-btn ${userLikes.has(event.id) ? 'liked' : ''}`}
                  onClick={(e) => toggleLike(e, event.id)}
                  title="Like"
                >
                  <svg className="like-icon" viewBox="0 0 24 24" width="18" height="18">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                  {event.likes_count > 0 && (
                    <span style={{ marginLeft: '4px', fontSize: '0.85rem' }}>{event.likes_count}</span>
                  )}
                </button>
                {!isPast && token && profile?.id && event.is_attending && (
                  <button
                    type="button"
                    className="ps-qr-trigger-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalEvent(event);
                    }}
                  >
                    <QrCode size={13} aria-hidden="true" />
                    <span>{t('events.view_qr_pass')}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })
      )}

      <QrCheckInPassModal
        isOpen={Boolean(modalEvent && token && profile?.id)}
        onClose={() => setModalEvent(null)}
        eventId={modalEvent?.id}
        eventTitle={modalEvent?.title}
        eventDate={modalEvent?.date}
        userId={profile?.id}
        memberName={profile?.full_name || profile?.name || profile?.username}
        memberRole={profile?.role}
        checkedIn={Boolean(modalEvent?.checked_in)}
      />
    </div>
  );
}

export default Events;
