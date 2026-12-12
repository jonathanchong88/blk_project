// frontend/src/components/WorshipSchedule.jsx
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { findBlackoutConflict } from '../utils/worshipBlackout';

function WorshipSchedule({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [events, setEvents] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [roles, setRoles] = useState([]);
  const [team, setTeam] = useState([]);
  const [blackouts, setBlackouts] = useState([]);
  const [myBlackouts, setMyBlackouts] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rsvpBusyId, setRsvpBusyId] = useState(null);

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [newAssignment, setNewAssignment] = useState({ role_id: '', member_id: '' });
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isStudio = location.pathname.startsWith('/studio');

  useEffect(() => {
    fetchData();
  }, [BASE_URL, token]);

  const fetchData = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [eventsRes, scheduleRes, rolesRes, teamRes, blackoutRes, profileRes, myBoRes] =
        await Promise.all([
          fetch(`${BASE_URL}/api/events`),
          fetch(`${BASE_URL}/api/worship/schedule`),
          fetch(`${BASE_URL}/api/worship/roles`),
          fetch(`${BASE_URL}/api/worship/team`),
          fetch(`${BASE_URL}/api/worship/blackout`).catch(() => null),
          token ? fetch(`${BASE_URL}/api/profile`, { headers }).catch(() => null) : Promise.resolve(null),
          token ? fetch(`${BASE_URL}/api/worship/blackout?mine=1`, { headers }).catch(() => null) : Promise.resolve(null),
        ]);

      if (blackoutRes?.ok) {
        const boData = await blackoutRes.json();
        setBlackouts(Array.isArray(boData) ? boData : []);
      }
      if (myBoRes?.ok) {
        const myBo = await myBoRes.json();
        setMyBlackouts(Array.isArray(myBo) ? myBo : []);
      }
      if (profileRes?.ok) {
        setProfile(await profileRes.json());
      }

      if (eventsRes.ok && scheduleRes.ok && rolesRes.ok && teamRes.ok) {
        const [eventsData, scheduleData, rolesData, teamData] = await Promise.all([
          eventsRes.json(),
          scheduleRes.json(),
          rolesRes.json(),
          teamRes.json(),
        ]);

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const upcomingEvents = (Array.isArray(eventsData) ? eventsData : [])
          .filter((e) => new Date(e.date) >= todayStart)
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        setEvents(upcomingEvents);
        setSchedule(Array.isArray(scheduleData) ? scheduleData : []);
        setRoles(Array.isArray(rolesData) ? rolesData : []);
        setTeam(Array.isArray(teamData) ? teamData : []);
      }
    } catch (error) {
      console.error('Error loading schedule data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRsvp = async (entryId, nextStatus) => {
    setRsvpBusyId(entryId);
    setStatusBanner(null);
    try {
      const res = await fetch(`${BASE_URL}/api/worship/schedule`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: entryId, rsvp_status: nextStatus }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update RSVP');
      }
      const updated = await res.json();
      setSchedule((prev) =>
        prev.map((s) => (s.id === entryId ? { ...s, rsvp_status: updated.rsvp_status || nextStatus } : s))
      );
      setStatusBanner({
        type: 'success',
        text: nextStatus === 'confirmed' ? t('worship.status_confirmed') : t('worship.status_declined'),
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    } finally {
      setRsvpBusyId(null);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedEvent || !newAssignment.role_id || !newAssignment.member_id) return;

    const isDuplicate = schedule.some(
      (s) => s.event_id === selectedEvent.id && s.member?.id == newAssignment.member_id
    );
    if (isDuplicate) {
      setStatusBanner({ type: 'info', text: 'This member is already assigned to this event.' });
      return;
    }

    try {
      const response = await fetch(`${BASE_URL}/api/worship/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEvent.id,
          ...newAssignment,
        }),
      });

      if (response.ok) {
        const newEntry = await response.json();
        setSchedule([...schedule, newEntry]);
        setNewAssignment({ role_id: '', member_id: '' });
      } else {
        setStatusBanner({ type: 'error', text: 'Failed to assign member' });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (entryId) => {
    if (!window.confirm('Remove this assignment?')) return;
    try {
      const response = await fetch(`${BASE_URL}/api/worship/schedule?id=${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        setSchedule(schedule.filter((s) => s.id !== entryId));
      }
    } catch (error) {
      console.error(error);
    }
  };

  const getFilteredMembers = () => {
    if (!newAssignment.role_id || showAllMembers) return team;
    const roleObj = roles.find((r) => String(r.id) === String(newAssignment.role_id));
    if (!roleObj) return team;
    return team.filter((m) => Array.isArray(m.roles) && m.roles.includes(roleObj.name));
  };

  const getStatusMeta = (status) => {
    if (status === 'confirmed') return { label: t('worship.status_confirmed'), cls: 'confirmed' };
    if (status === 'declined') return { label: t('worship.status_declined'), cls: 'declined' };
    return { label: t('worship.status_pending'), cls: 'pending' };
  };

  if (loading) return <div style={{ padding: '20px' }}>Loading schedule...</div>;

  // Find current user's next upcoming serving assignment for the dark hero card
  const myEmail = (profile?.email || profile?.username || '').trim().toLowerCase();
  const myName = (profile?.name || '').trim().toLowerCase();
  const nextServing = profile
    ? events
        .map((ev) => {
          const entry = schedule.find((s) => {
            if (String(s.event_id) !== String(ev.id)) return false;
            const eMail = (s.member?.email || '').trim().toLowerCase();
            if (eMail && myEmail && eMail === myEmail) return true;
            const eName = (s.member?.name || '').trim().toLowerCase();
            return !eMail && myName && eName && eName === myName;
          });
          return entry ? { event: ev, entry } : null;
        })
        .find(Boolean)
    : null;

  return (
    <div className="ps-ws-page">
      {/* Top Bar */}
      <div className="ps-ws-topbar">
        <button
          type="button"
          className="ps-ws-back"
          onClick={() => navigate(isStudio ? '/studio/worship' : '/')}
        >
          ← {t('worship.back_team')}
        </button>
        {token && (
          <button
            type="button"
            className="ps-btn-primary"
            style={{ padding: '6px 12px', fontSize: '12px' }}
            onClick={() => navigate('/events/create', { state: { from: 'worship' } })}
          >
            + Create Event
          </button>
        )}
      </div>

      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}

      {/* PWA 11 NextServingCard */}
      {nextServing && (
        <section className="ps-ws-hero" data-testid="ws-next-serving-card">
          <div className="ps-ws-hero-top">
            <span className="ps-ws-eyebrow">{t('worship.next_serving')}</span>
            <span className="ps-ws-hero-date">
              {new Date(nextServing.event.date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
          <h2 className="ps-ws-hero-title">
            {nextServing.entry.role?.name || 'Worship'} • {nextServing.event.title}
          </h2>
          <p className="ps-ws-hero-meta">
            {new Date(nextServing.event.date).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
            {nextServing.event.location ? ` • ${nextServing.event.location}` : ''}
          </p>
          <div className="ps-ws-hero-actions">
            <button
              type="button"
              className="ps-ws-accept-btn"
              disabled={rsvpBusyId === nextServing.entry.id}
              onClick={() => handleRsvp(nextServing.entry.id, 'confirmed')}
            >
              {t('worship.accept_cta')}
            </button>
            <button
              type="button"
              className="ps-ws-decline-btn"
              disabled={rsvpBusyId === nextServing.entry.id}
              onClick={() => handleRsvp(nextServing.entry.id, 'declined')}
            >
              {t('worship.decline_cta')}
            </button>
          </div>
        </section>
      )}

      {/* PWA 11 BandRosterCards */}
      {events.length === 0 ? (
        <div className="ps-ws-card" style={{ textAlign: 'center', color: '#71717a' }}>
          <p style={{ margin: 0, fontSize: '13px' }}>No upcoming events found.</p>
        </div>
      ) : (
        events.map((event) => {
          const eventSchedule = schedule.filter((s) => String(s.event_id) === String(event.id));
          return (
            <section key={event.id} className="ps-ws-card">
              <div className="ps-ws-card-head">
                <div>
                  <h3 className="ps-ws-card-title">{event.title}</h3>
                  <span className="ps-ws-card-meta">
                    {new Date(event.date).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                {token && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="ps-btn-outline"
                      style={{ padding: '4px 10px', fontSize: '11px' }}
                      onClick={() =>
                        navigate(
                          isStudio
                            ? `/studio/worship/planner/${event.id}`
                            : `/worship/planner/${event.id}`
                        )
                      }
                    >
                      Plan Service
                    </button>
                    {isStudio && (
                      <button
                        type="button"
                        className="ps-btn-primary"
                        style={{ padding: '4px 10px', fontSize: '11px' }}
                        onClick={() => setSelectedEvent(event)}
                      >
                        + Assign
                      </button>
                    )}
                  </div>
                )}
              </div>

              {eventSchedule.length === 0 ? (
                <p style={{ margin: 0, fontSize: '12px', color: '#71717a' }}>
                  No band members assigned yet.
                </p>
              ) : (
                eventSchedule.map((entry) => {
                  const statusMeta = getStatusMeta(entry.rsvp_status);
                  return (
                    <div key={entry.id} className="ps-ws-roster-row">
                      <div>
                        <div className="ps-ws-roster-name">{entry.member?.name || 'Member'}</div>
                        <div className="ps-ws-roster-role">{entry.role?.name || 'Worship'}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span className={`ps-ws-status-pill ${statusMeta.cls}`}>
                          {statusMeta.label}
                        </span>
                        {token && isStudio && (
                          <button
                            type="button"
                            onClick={() => handleDelete(entry.id)}
                            style={{
                              border: 'none',
                              background: 'none',
                              color: '#ff4757',
                              cursor: 'pointer',
                              fontSize: '14px',
                              padding: '0 4px',
                            }}
                            title="Remove assignment"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          );
        })
      )}

      {/* PWA 11 BlackoutCard */}
      {token && (
        <section className="ps-ws-blackout-card" data-testid="ws-blackout-card">
          <div>
            <div className="ps-ws-blackout-title">{t('profile.blackout_title')}</div>
            <div className="ps-ws-blackout-sub">
              {myBlackouts.length > 0
                ? `${myBlackouts[0].start_date}${
                    myBlackouts[0].end_date && myBlackouts[0].end_date !== myBlackouts[0].start_date
                      ? ` – ${myBlackouts[0].end_date}`
                      : ''
                  }${myBlackouts.length > 1 ? ` (+${myBlackouts.length - 1})` : ''}`
                : t('profile.blackout_empty')}
            </div>
          </div>
          <button
            type="button"
            className="ps-ws-manage-btn"
            onClick={() => navigate('/profile')}
          >
            {t('worship.manage_cta')}
          </button>
        </section>
      )}

      {/* Assign Member Modal */}
      {selectedEvent && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: 'white',
              padding: '24px',
              borderRadius: '14px',
              width: '90%',
              maxWidth: '460px',
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: '16px' }}>
              Manage Team: <span style={{ color: 'var(--ps-orange, #FE5708)' }}>{selectedEvent.title}</span>
            </h3>
            <form onSubmit={handleAssign} className="event-form">
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600, fontSize: '0.9rem' }}>
                Role
              </label>
              <select
                value={newAssignment.role_id}
                onChange={(e) => setNewAssignment({ ...newAssignment, role_id: e.target.value })}
                required
                style={{ width: '100%', padding: '10px', marginBottom: '14px', borderRadius: '8px', border: '1px solid #ddd' }}
              >
                <option value="">Select Role...</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <div style={{ marginBottom: '5px', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontWeight: 600 }}>Member</label>
                <label style={{ cursor: 'pointer', color: 'var(--ps-orange, #FE5708)' }}>
                  <input
                    type="checkbox"
                    checked={showAllMembers}
                    onChange={(e) => setShowAllMembers(e.target.checked)}
                    style={{ marginRight: '5px' }}
                  />
                  Show all
                </label>
              </div>
              <select
                value={newAssignment.member_id}
                onChange={(e) => setNewAssignment({ ...newAssignment, member_id: e.target.value })}
                required
                style={{ width: '100%', padding: '10px', marginBottom: '16px', borderRadius: '8px', border: '1px solid #ddd' }}
              >
                <option value="">Select Member...</option>
                {getFilteredMembers().map((m) => {
                  const isAssigned = schedule.some(
                    (s) => s.event_id === selectedEvent.id && s.member?.id === m.id
                  );
                  const conflict = findBlackoutConflict(blackouts, m, selectedEvent.date);
                  return (
                    <option key={m.id} value={m.id} disabled={isAssigned}>
                      {m.name}
                      {conflict ? ` (${t('planner.blackout_conflict')})` : ''}
                      {isAssigned ? ' (Already Assigned)' : ''}
                    </option>
                  );
                })}
              </select>

              {(() => {
                const chosen = team.find((m) => String(m.id) === String(newAssignment.member_id));
                const conflict = findBlackoutConflict(blackouts, chosen, selectedEvent.date);
                if (!conflict) return null;
                return (
                  <div style={{ marginBottom: '14px' }}>
                    <span className="ps-blackout-warning-badge" data-testid="schedule-blackout-warning">
                      ⚠ {t('planner.blackout_conflict')}: {conflict.start_date}
                      {conflict.end_date && conflict.end_date !== conflict.start_date
                        ? ` – ${conflict.end_date}`
                        : ''}
                      {conflict.reason ? ` (${conflict.reason})` : ''}
                    </span>
                  </div>
                );
              })()}

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  style={{
                    backgroundColor: '#f1f3f5',
                    color: '#495057',
                    border: 'none',
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Done
                </button>
                <button type="submit" className="ps-btn-primary" style={{ flex: 1, padding: '10px' }}>
                  Assign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorshipSchedule;
