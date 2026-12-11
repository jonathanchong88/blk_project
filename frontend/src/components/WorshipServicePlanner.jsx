// frontend/src/components/WorshipServicePlanner.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { findBlackoutConflict } from '../utils/worshipBlackout';

function WorshipServicePlanner({ token, BASE_URL }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const isStudio = location.pathname.startsWith('/studio');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: string }

  // Data States
  const [event, setEvent] = useState(null);
  const [details, setDetails] = useState({
    rehearsal_date: '',
    worship_leader_id: '',
    rehearsal_notes: '',
  });
  const [setlist, setSetlist] = useState([]);
  const [team, setTeam] = useState([]);
  const [blackouts, setBlackouts] = useState([]);
  const [rehearsalSlots, setRehearsalSlots] = useState([]);
  const [newSlot, setNewSlot] = useState({
    rehearsal_date: '',
    start_time: '',
    end_time: '',
    location: '',
    notes: '',
  });
  const [slotSaving, setSlotSaving] = useState(false);

  // Selection Pools
  const [allSongs, setAllSongs] = useState([]);
  const [teamPool, setTeamPool] = useState([]);
  const [roles, setRoles] = useState([]);

  // UI States
  const [showSongModal, setShowSongModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [songSearch, setSongSearch] = useState('');
  const [newAssignment, setNewAssignment] = useState({ role_id: '', member_id: '' });
  const [editingKeyId, setEditingKeyId] = useState(null);
  const [editingKeyVal, setEditingKeyVal] = useState('');

  useEffect(() => {
    fetchData();
  }, [id, BASE_URL]);

  const fetchData = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [eventRes, detailsRes, setlistRes, scheduleRes, songsRes, teamPoolRes, rolesRes, blackoutRes, rehearsalsRes] =
        await Promise.all([
          fetch(`${BASE_URL}/api/events/${id}`, { headers }),
          fetch(`${BASE_URL}/api/worship/events/${id}`, { headers }),
          fetch(`${BASE_URL}/api/events/setlist?event_id=${id}`),
          fetch(`${BASE_URL}/api/worship/schedule`),
          fetch(`${BASE_URL}/api/songs`),
          fetch(`${BASE_URL}/api/worship/team`),
          fetch(`${BASE_URL}/api/worship/roles`),
          fetch(`${BASE_URL}/api/worship/blackout`).catch(() => null),
          fetch(`${BASE_URL}/api/worship/rehearsals?event_id=${id}`).catch(() => null),
        ]);

      if (eventRes.ok) setEvent(await eventRes.json());
      if (detailsRes.ok) {
        const data = await detailsRes.json();
        setDetails({
          rehearsal_date: data.rehearsal_date
            ? new Date(data.rehearsal_date).toISOString().slice(0, 16)
            : '',
          worship_leader_id: data.worship_leader_id || '',
          rehearsal_notes: data.rehearsal_notes || '',
        });
      }
      if (setlistRes.ok) setSetlist(await setlistRes.json());
      if (scheduleRes.ok) {
        const allSchedule = await scheduleRes.json();
        setTeam(
          (Array.isArray(allSchedule) ? allSchedule : []).filter(
            (s) => String(s.event_id) === String(id)
          )
        );
      }
      if (songsRes.ok) setAllSongs(await songsRes.json());
      if (teamPoolRes.ok) setTeamPool(await teamPoolRes.json());
      if (rolesRes.ok) setRoles(await rolesRes.json());
      if (blackoutRes?.ok) {
        const boData = await blackoutRes.json();
        setBlackouts(Array.isArray(boData) ? boData : []);
      }
      if (rehearsalsRes?.ok) {
        const rehData = await rehearsalsRes.json();
        setRehearsalSlots(Array.isArray(rehData) ? rehData : []);
      }
    } catch (error) {
      console.error('Error loading planner data', error);
    } finally {
      setLoading(false);
    }
  };

  const savePlan = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const response = await fetch(`${BASE_URL}/api/worship/events/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rehearsal_date: details.rehearsal_date || null,
          worship_leader_id: details.worship_leader_id || null,
          rehearsal_notes: details.rehearsal_notes || '',
        }),
      });
      if (response.ok) {
        setStatusMessage({ type: 'success', text: t('planner.save_success') });
      } else {
        setStatusMessage({ type: 'error', text: t('planner.save_error') });
      }
    } catch (error) {
      console.error(error);
      setStatusMessage({ type: 'error', text: t('planner.save_error') });
    } finally {
      setSaving(false);
    }
  };

  const notifyTeamViaPush = async () => {
    if (!event) return;
    setNotifying(true);
    setStatusMessage(null);
    try {
      const rehearsalText = details.rehearsal_date
        ? ` • ${t('planner.rehearsal_label')}: ${new Date(details.rehearsal_date).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}`
        : '';
      const response = await fetch(`${BASE_URL}/api/notifications/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: `${t('planner.push_title')}: ${event.title}`,
          body: `${t('planner.push_body')}${rehearsalText}`,
          url: '/',
          audience: 'worship',
          event_id: id,
        }),
      });
      if (response.ok) {
        const resData = await response.json();
        setStatusMessage({
          type: 'success',
          text: t('planner.push_sent', { count: resData.sent ?? 0 }),
        });
      } else {
        setStatusMessage({ type: 'error', text: t('planner.push_error') });
      }
    } catch (error) {
      console.error(error);
      setStatusMessage({ type: 'error', text: t('planner.push_error') });
    } finally {
      setNotifying(false);
    }
  };

  const addSong = async (songId) => {
    try {
      const response = await fetch(`${BASE_URL}/api/events/setlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ event_id: id, song_id: songId, key_note: '' }),
      });
      if (response.ok) {
        const newEntry = await response.json();
        setSetlist([...setlist, newEntry]);
        setShowSongModal(false);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const saveKeyNote = async (entryId) => {
    try {
      const response = await fetch(`${BASE_URL}/api/events/setlist`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: entryId, key_note: editingKeyVal.trim() }),
      });
      if (response.ok) {
        const updated = await response.json();
        setSetlist((prev) => prev.map((s) => (s.id === entryId ? updated : s)));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setEditingKeyId(null);
    }
  };

  const moveSong = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= setlist.length) return;
    const current = setlist[index];
    const target = setlist[targetIdx];
    const currentSeq = current.sequence_number ?? index + 1;
    const targetSeq = target.sequence_number ?? targetIdx + 1;

    try {
      await Promise.all([
        fetch(`${BASE_URL}/api/events/setlist`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ id: current.id, sequence_number: targetSeq }),
        }),
        fetch(`${BASE_URL}/api/events/setlist`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ id: target.id, sequence_number: currentSeq }),
        }),
      ]);

      const next = [...setlist];
      next[index] = { ...target, sequence_number: currentSeq };
      next[targetIdx] = { ...current, sequence_number: targetSeq };
      setSetlist(next);
    } catch (error) {
      console.error(error);
    }
  };

  const removeSong = async (entryId) => {
    if (!window.confirm(t('planner.confirm_remove_song'))) return;
    try {
      await fetch(`${BASE_URL}/api/events/setlist?id=${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setSetlist(setlist.filter((s) => s.id !== entryId));
    } catch (error) {
      console.error(error);
    }
  };

  const addTeamMember = async (e) => {
    e.preventDefault();
    if (!newAssignment.role_id || !newAssignment.member_id) return;

    if (team.some((tItem) => String(tItem.member?.id) === String(newAssignment.member_id))) {
      alert(t('planner.member_already_assigned'));
      return;
    }

    try {
      const response = await fetch(`${BASE_URL}/api/worship/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ event_id: id, ...newAssignment }),
      });
      if (response.ok) {
        const newEntry = await response.json();
        setTeam([...team, newEntry]);
        setShowTeamModal(false);
        setNewAssignment({ role_id: '', member_id: '' });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const removeTeamMember = async (entryId) => {
    if (!window.confirm(t('planner.confirm_remove_member'))) return;
    try {
      await fetch(`${BASE_URL}/api/worship/schedule?id=${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setTeam(team.filter((tItem) => tItem.id !== entryId));
    } catch (error) {
      console.error(error);
    }
  };

  const addRehearsalSlot = async (e) => {
    e.preventDefault();
    if (!newSlot.rehearsal_date) return;
    setSlotSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/api/worship/rehearsals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ event_id: id, ...newSlot }),
      });
      if (res.ok) {
        const created = await res.json();
        setRehearsalSlots((prev) => [...prev, created]);
        setNewSlot({ rehearsal_date: '', start_time: '', end_time: '', location: '', notes: '' });
      }
    } catch (err) {
      console.error('Error adding rehearsal slot:', err);
    } finally {
      setSlotSaving(false);
    }
  };

  const deleteRehearsalSlot = async (slotId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/worship/rehearsals?id=${encodeURIComponent(slotId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setRehearsalSlots((prev) => prev.filter((s) => String(s.id) !== String(slotId)));
      }
    } catch (err) {
      console.error('Error deleting rehearsal slot:', err);
    }
  };

  if (loading) return <div className="studio-planner-loading">{t('planner.loading')}</div>;
  if (!event) return <div className="studio-planner-loading">{t('planner.event_not_found')}</div>;

  const confirmedCount = team.filter((m) => m.rsvp_status === 'confirmed').length;

  const getRsvpMeta = (status) => {
    if (status === 'confirmed') {
      return { label: t('planner.rsvp_confirmed'), cls: 'confirmed' };
    }
    if (status === 'declined') {
      return { label: t('planner.rsvp_declined'), cls: 'declined' };
    }
    return { label: t('planner.rsvp_pending'), cls: 'pending' };
  };

  return (
    <div className="studio-planner">
      {/* Header */}
      <div className="studio-planner-header">
        <div>
          <button
            type="button"
            onClick={() => navigate(isStudio ? '/studio/worship' : '/worship/schedule')}
            className="studio-planner-back"
          >
            ← {t('planner.back_to_schedule')}
          </button>
          <h2 className="studio-planner-title">{t('planner.title')}</h2>
          <p className="studio-planner-subtitle">
            {event.title} —{' '}
            {new Date(event.date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
            {details.rehearsal_date && (
              <>
                {' '}
                • {t('planner.rehearsal_label')}:{' '}
                {new Date(details.rehearsal_date).toLocaleString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </>
            )}
          </p>
        </div>

        <div className="studio-planner-actions">
          <button
            type="button"
            className="studio-planner-btn-secondary"
            onClick={notifyTeamViaPush}
            disabled={notifying}
          >
            {notifying ? t('planner.notifying') : t('planner.notify_team_push')}
          </button>
          <button
            type="button"
            className="studio-planner-btn-primary"
            onClick={savePlan}
            disabled={saving}
          >
            {saving ? t('planner.saving') : t('planner.save_plan')}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`studio-planner-banner ${statusMessage.type}`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* 2-Column Main Grid */}
      <div className="studio-planner-grid">
        {/* Left Column: Band Roster & Serving RSVPs */}
        <section className="studio-planner-card" aria-label={t('planner.band_roster')}>
          <div className="studio-planner-card-head">
            <div className="studio-planner-card-title-row">
              <h3>{t('planner.band_roster')}</h3>
              <span className="studio-planner-confirmed-badge" data-testid="roster-confirmed-count">
                {confirmedCount}/{team.length} {t('planner.confirmed_suffix')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTeamModal(true)}
              className="studio-planner-add-btn"
            >
              + {t('planner.add_member')}
            </button>
          </div>

          <div className="studio-planner-meta-fields">
            <label className="studio-planner-field">
              <span>{t('planner.rehearsal_time')}</span>
              <input
                type="datetime-local"
                value={details.rehearsal_date}
                onChange={(e) => setDetails({ ...details, rehearsal_date: e.target.value })}
              />
            </label>
            <label className="studio-planner-field">
              <span>{t('planner.worship_leader')}</span>
              <select
                value={details.worship_leader_id}
                onChange={(e) => setDetails({ ...details, worship_leader_id: e.target.value })}
              >
                <option value="">-- {t('planner.select_leader')} --</option>
                {team.map((tItem) => (
                  <option key={tItem.member?.id || tItem.id} value={tItem.member?.id || ''}>
                    {tItem.member?.name} ({tItem.role?.name})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {team.length === 0 ? (
            <p className="studio-planner-empty">{t('planner.no_team')}</p>
          ) : (
            <ul className="studio-planner-roster-list">
              {team.map((tItem) => {
                const rsvp = getRsvpMeta(tItem.rsvp_status);
                const isLeader =
                  details.worship_leader_id &&
                  String(details.worship_leader_id) === String(tItem.member?.id);
                const rosterConflict = findBlackoutConflict(blackouts, tItem.member, event.date);

                return (
                  <li key={tItem.id} className="studio-planner-roster-row">
                    <div className="studio-planner-roster-info">
                      <span className="studio-planner-role-label">
                        {tItem.role?.name}
                        {isLeader ? ` • ${t('planner.leader_tag')}` : ''}
                      </span>
                      <span className="studio-planner-member-name">
                        {tItem.member?.name}
                        {rosterConflict && (
                          <span className="ps-blackout-warning-badge" style={{ marginLeft: '6px' }}>
                            ⚠ {t('planner.blackout_conflict')}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="studio-planner-roster-right">
                      <span className={`studio-rsvp-pill ${rsvp.cls}`}>{rsvp.label}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${tItem.member?.name}`}
                        onClick={() => removeTeamMember(tItem.id)}
                        className="studio-planner-remove-btn"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Column: Order of Worship & Chords + Rehearsal Notes */}
        <div className="studio-planner-right-col">
          <section className="studio-planner-card" aria-label={t('planner.order_of_worship')}>
            <div className="studio-planner-card-head">
              <h3>{t('planner.order_of_worship')}</h3>
              <button
                type="button"
                onClick={() => setShowSongModal(true)}
                className="studio-planner-add-btn"
              >
                + {t('planner.add_song')}
              </button>
            </div>

            {setlist.length === 0 ? (
              <p className="studio-planner-empty">{t('planner.no_songs')}</p>
            ) : (
              <ul className="studio-planner-setlist">
                {setlist.map((s, idx) => {
                  const pdfUrl =
                    s.song?.music_sheet_url ||
                    (Array.isArray(s.song?.music_sheet_files) && s.song.music_sheet_files[0]) ||
                    null;

                  return (
                    <li key={s.id} className="studio-planner-song-row">
                      <span className="studio-planner-song-num">
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="studio-planner-song-main">
                        <div className="studio-planner-song-title">{s.song?.title}</div>
                        <div className="studio-planner-song-meta">
                          {s.song?.author || t('home.unknown_author')}
                          {s.song?.bpm ? ` • ${s.song.bpm} BPM` : ''}
                        </div>
                      </div>

                      <div className="studio-planner-song-controls">
                        {editingKeyId === s.id ? (
                          <input
                            type="text"
                            className="studio-planner-key-input"
                            value={editingKeyVal}
                            placeholder="Key"
                            aria-label="Edit song key"
                            onChange={(e) => setEditingKeyVal(e.target.value)}
                            onBlur={() => saveKeyNote(s.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveKeyNote(s.id);
                              if (e.key === 'Escape') setEditingKeyId(null);
                            }}
                            autoFocus
                          />
                        ) : (
                          <button
                            type="button"
                            className="studio-planner-key-badge"
                            onClick={() => {
                              setEditingKeyId(s.id);
                              setEditingKeyVal(s.key_note || '');
                            }}
                            title={t('planner.edit_key_hint')}
                          >
                            {s.key_note ? `Key: ${s.key_note}` : `+ ${t('planner.key_label')}`}
                          </button>
                        )}

                        {pdfUrl && (
                          <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="studio-planner-pdf-link"
                          >
                            {t('planner.pdf_chords')}
                          </a>
                        )}

                        <button
                          type="button"
                          aria-label="Move song up"
                          disabled={idx === 0}
                          onClick={() => moveSong(idx, -1)}
                          className="studio-planner-order-btn"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Move song down"
                          disabled={idx === setlist.length - 1}
                          onClick={() => moveSong(idx, 1)}
                          className="studio-planner-order-btn"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${s.song?.title}`}
                          onClick={() => removeSong(s.id)}
                          className="studio-planner-remove-btn"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="studio-planner-card" aria-label={t('planner.rehearsal_notes_title')}>
            <div className="studio-planner-card-head">
              <h3>{t('planner.rehearsal_notes_title')}</h3>
            </div>
            <textarea
              className="studio-planner-notes-input"
              rows={4}
              value={details.rehearsal_notes}
              onChange={(e) => setDetails({ ...details, rehearsal_notes: e.target.value })}
              placeholder={t('planner.rehearsal_notes_placeholder')}
              aria-label={t('planner.rehearsal_notes_title')}
            />
          </section>

          <section className="studio-planner-card" aria-label={t('planner.rehearsal_slots_title')}>
            <div className="studio-planner-card-head">
              <h3>{t('planner.rehearsal_slots_title')}</h3>
            </div>

            {rehearsalSlots.length === 0 ? (
              <p className="studio-planner-empty">{t('planner.rehearsal_slot_empty')}</p>
            ) : (
              <div className="ps-rehearsal-slots-list">
                {rehearsalSlots.map((slot) => (
                  <div key={slot.id} className="ps-rehearsal-slot-row" data-testid={`rehearsal-slot-${slot.id}`}>
                    <div>
                      <strong>
                        {slot.rehearsal_date}
                        {slot.start_time ? ` • ${slot.start_time}${slot.end_time ? `–${slot.end_time}` : ''}` : ''}
                      </strong>
                      {slot.location && <div style={{ fontSize: '12px', color: '#475569' }}>{slot.location}</div>}
                      {slot.notes && <div style={{ fontSize: '12px', color: '#64748b' }}>{slot.notes}</div>}
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove rehearsal ${slot.rehearsal_date}`}
                      className="studio-planner-remove-btn"
                      onClick={() => deleteRehearsalSlot(slot.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form className="ps-rehearsal-slot-form" onSubmit={addRehearsalSlot}>
              <input
                type="date"
                aria-label={t('planner.rehearsal_date_label')}
                className="ps-blackout-input"
                value={newSlot.rehearsal_date}
                onChange={(e) => setNewSlot((p) => ({ ...p, rehearsal_date: e.target.value }))}
                required
              />
              <input
                type="time"
                aria-label={t('planner.rehearsal_start_label')}
                className="ps-blackout-input"
                value={newSlot.start_time}
                onChange={(e) => setNewSlot((p) => ({ ...p, start_time: e.target.value }))}
              />
              <input
                type="time"
                aria-label={t('planner.rehearsal_end_label')}
                className="ps-blackout-input"
                value={newSlot.end_time}
                onChange={(e) => setNewSlot((p) => ({ ...p, end_time: e.target.value }))}
              />
              <input
                type="text"
                aria-label={t('planner.rehearsal_location_label')}
                placeholder={t('planner.rehearsal_location_placeholder')}
                className="ps-blackout-input"
                value={newSlot.location}
                onChange={(e) => setNewSlot((p) => ({ ...p, location: e.target.value }))}
              />
              <input
                type="text"
                aria-label={t('planner.rehearsal_slot_notes_placeholder')}
                placeholder={t('planner.rehearsal_slot_notes_placeholder')}
                className="ps-blackout-input"
                value={newSlot.notes}
                onChange={(e) => setNewSlot((p) => ({ ...p, notes: e.target.value }))}
              />
              <button
                type="submit"
                className="studio-planner-btn-primary"
                disabled={slotSaving}
              >
                + {t('planner.rehearsal_slot_add')}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Add Song Modal */}
      {showSongModal && (
        <div className="studio-planner-modal-backdrop">
          <div className="studio-planner-modal">
            <h3>{t('planner.add_song')}</h3>
            <input
              type="text"
              placeholder={t('planner.search_songs')}
              value={songSearch}
              onChange={(e) => setSongSearch(e.target.value)}
              className="studio-planner-modal-input"
            />
            <div className="studio-planner-modal-list">
              {allSongs
                .filter((s) => s.title.toLowerCase().includes(songSearch.toLowerCase()))
                .map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => addSong(s.id)}
                    className="studio-planner-modal-item"
                  >
                    <span>{s.title}</span>
                    <small>{s.author}</small>
                  </button>
                ))}
            </div>
            <button
              type="button"
              onClick={() => setShowSongModal(false)}
              className="studio-planner-btn-secondary"
            >
              {t('planner.close')}
            </button>
          </div>
        </div>
      )}

      {/* Add Team Modal */}
      {showTeamModal && (
        <div className="studio-planner-modal-backdrop">
          <div className="studio-planner-modal">
            <h3>{t('planner.add_member')}</h3>
            <form onSubmit={addTeamMember}>
              <div className="studio-planner-field" style={{ marginBottom: '12px' }}>
                <span>{t('planner.role_label')}</span>
                <select
                  value={newAssignment.role_id}
                  onChange={(e) =>
                    setNewAssignment({ ...newAssignment, role_id: e.target.value })
                  }
                  required
                >
                  <option value="">{t('planner.select_role')}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="studio-planner-field" style={{ marginBottom: '16px' }}>
                <span>{t('planner.member_label')}</span>
                <select
                  value={newAssignment.member_id}
                  onChange={(e) =>
                    setNewAssignment({ ...newAssignment, member_id: e.target.value })
                  }
                  required
                >
                  <option value="">{t('planner.select_member')}</option>
                  {teamPool.map((m) => {
                    const conflict = findBlackoutConflict(blackouts, m, event.date);
                    return (
                      <option
                        key={m.id}
                        value={m.id}
                        disabled={team.some((tItem) => String(tItem.member?.id) === String(m.id))}
                      >
                        {m.name}
                        {conflict ? ` (${t('planner.blackout_conflict')})` : ''}
                      </option>
                    );
                  })}
                </select>
                {(() => {
                  const chosen = teamPool.find((m) => String(m.id) === String(newAssignment.member_id));
                  const conflict = findBlackoutConflict(blackouts, chosen, event.date);
                  if (!conflict) return null;
                  return (
                    <div style={{ marginTop: '8px' }}>
                      <span className="ps-blackout-warning-badge" data-testid="planner-blackout-warning">
                        ⚠ {t('planner.blackout_conflict')}:{' '}
                        {t('planner.blackout_conflict_detail', {
                          start: conflict.start_date,
                          end: conflict.end_date || conflict.start_date,
                        })}
                        {conflict.reason ? ` (${conflict.reason})` : ''}
                      </span>
                    </div>
                  );
                })()}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowTeamModal(false)}
                  className="studio-planner-btn-secondary"
                  style={{ flex: 1 }}
                >
                  {t('planner.cancel')}
                </button>
                <button type="submit" className="studio-planner-btn-primary" style={{ flex: 1 }}>
                  {t('planner.add')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorshipServicePlanner;
