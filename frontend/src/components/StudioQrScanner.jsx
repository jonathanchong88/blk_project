import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import jsQR from 'jsqr';
import { Download } from 'lucide-react';
import { formatPassCode, parseQrPayload } from '../utils/qrPass';
import { buildAttendanceCsv, buildAttendanceFilename, downloadCsv } from '../utils/csvExport';

function StudioQrScanner({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialEventId = searchParams.get('eventId') || '';

  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(initialEventId);
  const [attendees, setAttendees] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [recentCheckIns, setRecentCheckIns] = useState([]);
  const [manualInput, setManualInput] = useState('');
  const [banner, setBanner] = useState(null); // { type: 'success'|'info'|'error', text: string }
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [rosterFilter, setRosterFilter] = useState('all');
  const [togglingUserId, setTogglingUserId] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastScanRef = useRef({ payload: '', ts: 0 });

  const selectedEvent = events.find((ev) => String(ev.id) === String(selectedEventId)) || null;

  // Fetch events & member directory
  useEffect(() => {
    let active = true;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    fetch(`${BASE_URL}/api/events`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        setEvents(data);
        if (!initialEventId && data.length > 0) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const nextUpcoming = data.find((ev) => new Date(ev.date) >= today) || data[0];
          setSelectedEventId(String(nextUpcoming.id));
        }
      })
      .catch((err) => console.error('Error fetching events:', err));

    if (token) {
      fetch(`${BASE_URL}/api/users`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          if (active && Array.isArray(data)) setAllUsers(data);
        })
        .catch((err) => console.error('Error fetching users:', err));
    }

    const handleToggleRosterCheckIn = async (member) => {
    if (!selectedEventId) return;
    const nextCheckedIn = !member.checked_in;
    setTogglingUserId(member.id);
    try {
      const res = await fetch(`${BASE_URL}/api/events/checkin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEventId,
          user_id: member.id,
          checked_in: nextCheckedIn,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) =>
            String(a.id) === String(member.id) ? { ...a, checked_in: nextCheckedIn } : a
          )
        );
        const displayName = member.name || member.username || `Member #${member.id}`;
        if (nextCheckedIn) {
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setRecentCheckIns((prev) => [
            {
              id: `${member.id}-${Date.now()}`,
              userId: member.id,
              name: displayName,
              source: 'manual',
              time: timeStr,
            },
            ...prev.filter((item) => String(item.userId ?? item.id) !== String(member.id)),
          ]);
        } else {
          setRecentCheckIns((prev) =>
            prev.filter((item) => String(item.userId ?? item.id) !== String(member.id))
          );
        }
      }
    } catch (err) {
      console.error('Toggle check-in failed:', err);
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(selectedEvent, attendees);
    const filename = buildAttendanceFilename(selectedEvent);
    downloadCsv(filename, csv);
  };

  const filteredRoster = attendees.filter((a) => {
    if (rosterFilter === 'checked_in') return Boolean(a.checked_in);
    if (rosterFilter === 'not_arrived') return !a.checked_in;
    return true;
  });

  return () => {
      active = false;
    };
  }, [token, BASE_URL, initialEventId]);

  // Fetch check-in list for selected event
  useEffect(() => {
    let active = true;
    if (!selectedEventId || !token) return;

    fetch(`${BASE_URL}/api/events/checkin?event_id=${selectedEventId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        setAttendees(data);
        const alreadyCheckedIn = data
          .filter((a) => a.checked_in)
          .map((a) => ({
            id: a.id,
            userId: a.id,
            name: a.name || a.username || `Member #${a.id}`,
            source: 'qr',
            time: '',
          }));
        setRecentCheckIns(alreadyCheckedIn);
      })
      .catch((err) => console.error('Error fetching check-ins:', err));

    const handleToggleRosterCheckIn = async (member) => {
    if (!selectedEventId) return;
    const nextCheckedIn = !member.checked_in;
    setTogglingUserId(member.id);
    try {
      const res = await fetch(`${BASE_URL}/api/events/checkin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEventId,
          user_id: member.id,
          checked_in: nextCheckedIn,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) =>
            String(a.id) === String(member.id) ? { ...a, checked_in: nextCheckedIn } : a
          )
        );
        const displayName = member.name || member.username || `Member #${member.id}`;
        if (nextCheckedIn) {
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setRecentCheckIns((prev) => [
            {
              id: `${member.id}-${Date.now()}`,
              userId: member.id,
              name: displayName,
              source: 'manual',
              time: timeStr,
            },
            ...prev.filter((item) => String(item.userId ?? item.id) !== String(member.id)),
          ]);
        } else {
          setRecentCheckIns((prev) =>
            prev.filter((item) => String(item.userId ?? item.id) !== String(member.id))
          );
        }
      }
    } catch (err) {
      console.error('Toggle check-in failed:', err);
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(selectedEvent, attendees);
    const filename = buildAttendanceFilename(selectedEvent);
    downloadCsv(filename, csv);
  };

  const filteredRoster = attendees.filter((a) => {
    if (rosterFilter === 'checked_in') return Boolean(a.checked_in);
    if (rosterFilter === 'not_arrived') return !a.checked_in;
    return true;
  });

  return () => {
      active = false;
    };
  }, [selectedEventId, token, BASE_URL]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const performCheckIn = useCallback(
    async (userId, source, fallbackName = null) => {
      if (!selectedEventId) return;

      const existing = attendees.find((a) => String(a.id) === String(userId));
      const matchedUser =
        existing || allUsers.find((u) => String(u.id) === String(userId));
      const displayName =
        matchedUser?.name || matchedUser?.username || fallbackName || `Member #${userId}`;

      if (existing?.checked_in) {
        setBanner({
          type: 'info',
          text: t('scanner.status_already', { name: displayName }),
        });
        return;
      }

      try {
        const res = await fetch(`${BASE_URL}/api/events/checkin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            event_id: selectedEventId,
            user_id: userId,
            checked_in: true,
          }),
        });

        if (!res.ok) {
          throw new Error('Check-in request failed');
        }

        const result = await res.json().catch(() => ({}));
        const confirmedMember = result.attendee || matchedUser || { id: userId, name: displayName };
        const finalName = confirmedMember.name || confirmedMember.username || displayName;
        const code = formatPassCode(userId, selectedEvent?.date);
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        setAttendees((prev) => {
          const exists = prev.some((a) => String(a.id) === String(userId));
          if (exists) {
            return prev.map((a) =>
              String(a.id) === String(userId) ? { ...a, checked_in: true } : a
            );
          }
          return [...prev, { ...confirmedMember, id: userId, checked_in: true }];
        });

        setRecentCheckIns((prev) => [
          {
            id: `${userId}-${Date.now()}`,
            userId,
            name: finalName,
            source,
            time: timeStr,
          },
          ...prev.filter((item) => String(item.userId ?? item.id) !== String(userId)),
        ]);

        setBanner({
          type: 'success',
          text: t('scanner.status_checked_in', { name: finalName, code, time: timeStr }),
        });
      } catch (err) {
        console.error('Check-in failed:', err);
        setBanner({
          type: 'error',
          text: t('scanner.error_checkin_failed'),
        });
      }
    },
    [selectedEventId, attendees, allUsers, BASE_URL, token, selectedEvent, t]
  );

  const handleQrPayload = useCallback(
    async (rawText) => {
      const now = Date.now();
      if (lastScanRef.current.payload === rawText && now - lastScanRef.current.ts < 2500) {
        return;
      }
      lastScanRef.current = { payload: rawText, ts: now };

      const parsed = parseQrPayload(rawText);
      if (!parsed) {
        setBanner({ type: 'error', text: t('scanner.error_invalid_qr') });
        return;
      }

      if (selectedEventId && String(parsed.eventId) !== String(selectedEventId)) {
        setBanner({ type: 'error', text: t('scanner.error_wrong_event') });
        return;
      }

      await performCheckIn(parsed.userId, 'qr');
    },
    [selectedEventId, performCheckIn, t]
  );

  const startCamera = async () => {
    setCameraError(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth || 320;
          canvas.height = video.videoHeight || 240;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height);
            if (decoded?.data) {
              handleQrPayload(decoded.data);
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError(true);
      setCameraActive(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const query = manualInput.trim();
    if (!query) return;

    // Allow pasting/scanning raw PS:<eventId>:<userId> or JSON { event_id, user_id } payload directly
    if (/^PS:/i.test(query) || (query.startsWith('{') && query.endsWith('}'))) {
      await handleQrPayload(query);
      setManualInput('');
      return;
    }

    const qLower = query.toLowerCase();
    const pool = [...attendees, ...allUsers];
    const match = pool.find((u) => {
      const name = (u.name || '').toLowerCase();
      const username = (u.username || '').toLowerCase();
      const idStr = String(u.id || '').toLowerCase();
      const passCode = formatPassCode(u.id, selectedEvent?.date).toLowerCase();
      const handleToggleRosterCheckIn = async (member) => {
    if (!selectedEventId) return;
    const nextCheckedIn = !member.checked_in;
    setTogglingUserId(member.id);
    try {
      const res = await fetch(`${BASE_URL}/api/events/checkin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEventId,
          user_id: member.id,
          checked_in: nextCheckedIn,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) =>
            String(a.id) === String(member.id) ? { ...a, checked_in: nextCheckedIn } : a
          )
        );
        const displayName = member.name || member.username || `Member #${member.id}`;
        if (nextCheckedIn) {
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setRecentCheckIns((prev) => [
            {
              id: `${member.id}-${Date.now()}`,
              userId: member.id,
              name: displayName,
              source: 'manual',
              time: timeStr,
            },
            ...prev.filter((item) => String(item.userId ?? item.id) !== String(member.id)),
          ]);
        } else {
          setRecentCheckIns((prev) =>
            prev.filter((item) => String(item.userId ?? item.id) !== String(member.id))
          );
        }
      }
    } catch (err) {
      console.error('Toggle check-in failed:', err);
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(selectedEvent, attendees);
    const filename = buildAttendanceFilename(selectedEvent);
    downloadCsv(filename, csv);
  };

  const filteredRoster = attendees.filter((a) => {
    if (rosterFilter === 'checked_in') return Boolean(a.checked_in);
    if (rosterFilter === 'not_arrived') return !a.checked_in;
    return true;
  });

  return (
        name.includes(qLower) ||
        username.includes(qLower) ||
        idStr === qLower ||
        passCode === qLower
      );
    });

    if (!match) {
      setBanner({
        type: 'error',
        text: t('scanner.error_member_not_found', { query }),
      });
      return;
    }

    await performCheckIn(match.id, 'manual', match.name || match.username);
    setManualInput('');
  };

  const confirmedAttendees = attendees.filter((a) => a.registration_status !== 'waitlisted');
  const checkedInCount = confirmedAttendees
    .filter((a) => a.checked_in)
    .reduce((sum, a) => sum + 1 + Math.max(0, Number(a.guest_count) || 0), 0);
  const totalCount = confirmedAttendees.reduce(
    (sum, a) => sum + 1 + Math.max(0, Number(a.guest_count) || 0),
    0
  );
  const totalGuests = confirmedAttendees.reduce(
    (sum, a) => sum + Math.max(0, Number(a.guest_count) || 0),
    0
  );
  const attendancePct = totalCount > 0 ? Math.round((checkedInCount / totalCount) * 100) : 0;

  const trimmedQuery = manualInput.trim();
  const showSuggestions =
    trimmedQuery.length >= 2 &&
    !/^PS:/i.test(trimmedQuery) &&
    !(trimmedQuery.startsWith('{') && trimmedQuery.endsWith('}'));

  const manualSuggestions = showSuggestions
    ? Array.from(
        [...attendees, ...allUsers]
          .reduce((map, u) => {
            const key = String(u.id);
            const prev = map.get(key);
            map.set(key, {
              ...prev,
              ...u,
              checked_in: Boolean(prev?.checked_in || u.checked_in),
            });
            return map;
          }, new Map())
          .values()
      )
        .filter((u) => {
          const q = trimmedQuery.toLowerCase();
          const name = (u.name || '').toLowerCase();
          const username = (u.username || '').toLowerCase();
          const passCode = formatPassCode(u.id, selectedEvent?.date).toLowerCase();
          return name.includes(q) || username.includes(q) || passCode.includes(q);
        })
        .slice(0, 5)
    : [];

  const handleToggleRosterCheckIn = async (member) => {
    if (!selectedEventId) return;
    const nextCheckedIn = !member.checked_in;
    setTogglingUserId(member.id);
    try {
      const res = await fetch(`${BASE_URL}/api/events/checkin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEventId,
          user_id: member.id,
          checked_in: nextCheckedIn,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) =>
            String(a.id) === String(member.id) ? { ...a, checked_in: nextCheckedIn } : a
          )
        );
        const displayName = member.name || member.username || `Member #${member.id}`;
        if (nextCheckedIn) {
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setRecentCheckIns((prev) => [
            {
              id: `${member.id}-${Date.now()}`,
              userId: member.id,
              name: displayName,
              source: 'manual',
              time: timeStr,
            },
            ...prev.filter((item) => String(item.userId ?? item.id) !== String(member.id)),
          ]);
        } else {
          setRecentCheckIns((prev) =>
            prev.filter((item) => String(item.userId ?? item.id) !== String(member.id))
          );
        }
      }
    } catch (err) {
      console.error('Toggle check-in failed:', err);
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(selectedEvent, attendees);
    const filename = buildAttendanceFilename(selectedEvent);
    downloadCsv(filename, csv);
  };

  const filteredRoster = attendees.filter((a) => {
    if (rosterFilter === 'checked_in') return Boolean(a.checked_in);
    if (rosterFilter === 'not_arrived') return !a.checked_in;
    return true;
  });

  return (
    <section>
      <div className="studio-scanner-header">
        <div className="studio-page-header" style={{ marginBottom: 0 }}>
          <h1>{t('studio.scanner_title')}</h1>
          <p>
            {selectedEvent ? `${selectedEvent.title} • ` : ''}
            {t('scanner.subtitle')}
          </p>
        </div>

        <div className="studio-scanner-controls">
          <select
            aria-label={t('scanner.select_event')}
            className="studio-event-select"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setBanner(null);
            }}
          >
            {events.map((ev) => (
              <option key={ev.id} value={String(ev.id)}>
                {ev.title}
              </option>
            ))}
          </select>

          <span className={`studio-camera-badge ${cameraActive ? 'active' : ''}`}>
            ● {cameraActive ? t('scanner.camera_active') : t('scanner.camera_off')}
          </span>
        </div>
      </div>

      <div className="studio-scanner-grid">
        {/* Left: Browser Camera Viewfinder & Manual Fallback */}
        <div className="studio-scanner-panel">
          <span className="studio-scanner-pill">{t('scanner.scanning_badge')}</span>

          <div className="studio-viewfinder">
            <video ref={videoRef} autoPlay playsInline muted style={{ display: cameraActive ? 'block' : 'none' }} />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            {cameraActive ? (
              <div className="studio-scan-line" aria-hidden="true" />
            ) : (
              <div className="studio-viewfinder-placeholder">
                <p style={{ margin: '0 0 12px 0' }}>{t('scanner.align_hint')}</p>
                <button
                  type="button"
                  className="ps-rsvp-btn"
                  onClick={startCamera}
                >
                  {t('scanner.start_camera')}
                </button>
              </div>
            )}
          </div>

          {cameraActive && (
            <button
              type="button"
              className="studio-logout-btn"
              onClick={stopCamera}
            >
              {t('scanner.stop_camera')}
            </button>
          )}

          {cameraError && (
            <div className="studio-scanner-banner info" role="status">
              {t('scanner.camera_unavailable')}
            </div>
          )}

          {banner && (
            <div className={`studio-scanner-banner ${banner.type}`} role="status">
              {banner.text}
            </div>
          )}

          <form className="studio-manual-form" onSubmit={handleManualSubmit}>
            <input
              type="text"
              className="studio-manual-input"
              placeholder={t('scanner.manual_placeholder')}
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
            />
            <button type="submit" className="studio-manual-submit">
              {t('scanner.manual_submit')}
            </button>
          </form>

          {manualSuggestions.length > 0 && (
            <div className="studio-manual-suggestions" role="listbox" aria-label="Member suggestions">
              {manualSuggestions.map((member) => {
                const displayName = member.name || member.username || `Member #${member.id}`;
                const code = formatPassCode(member.id, selectedEvent?.date);
                const handleToggleRosterCheckIn = async (member) => {
    if (!selectedEventId) return;
    const nextCheckedIn = !member.checked_in;
    setTogglingUserId(member.id);
    try {
      const res = await fetch(`${BASE_URL}/api/events/checkin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_id: selectedEventId,
          user_id: member.id,
          checked_in: nextCheckedIn,
        }),
      });
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) =>
            String(a.id) === String(member.id) ? { ...a, checked_in: nextCheckedIn } : a
          )
        );
        const displayName = member.name || member.username || `Member #${member.id}`;
        if (nextCheckedIn) {
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setRecentCheckIns((prev) => [
            {
              id: `${member.id}-${Date.now()}`,
              userId: member.id,
              name: displayName,
              source: 'manual',
              time: timeStr,
            },
            ...prev.filter((item) => String(item.userId ?? item.id) !== String(member.id)),
          ]);
        } else {
          setRecentCheckIns((prev) =>
            prev.filter((item) => String(item.userId ?? item.id) !== String(member.id))
          );
        }
      }
    } catch (err) {
      console.error('Toggle check-in failed:', err);
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(selectedEvent, attendees);
    const filename = buildAttendanceFilename(selectedEvent);
    downloadCsv(filename, csv);
  };

  const filteredRoster = attendees.filter((a) => {
    if (rosterFilter === 'checked_in') return Boolean(a.checked_in);
    if (rosterFilter === 'not_arrived') return !a.checked_in;
    return true;
  });

  return (
                  <button
                    key={member.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="studio-suggestion-item"
                    onClick={async () => {
                      await performCheckIn(member.id, 'manual', displayName);
                      setManualInput('');
                    }}
                  >
                    <span>
                      <strong>{displayName}</strong>{' '}
                      <span className="studio-suggestion-code">({code})</span>
                    </span>
                    <span className="studio-suggestion-status">
                      {member.checked_in ? t('qr.checked_in') : t('scanner.manual_submit')}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Live Attendance Counter & Recent Check-Ins */}
        <div className="studio-attendance-card">
          <h2 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 700 }}>
            {t('scanner.live_attendance')}
          </h2>

          <div className="studio-attendance-top">
            <div className="studio-attendance-count" data-testid="attendance-ratio">
              {checkedInCount} / {totalCount}
            </div>
            <span className="studio-attendance-pct">
              {t('scanner.percent_checked_in', { percent: attendancePct })}
            </span>
          </div>

          <div className="studio-progress-track" aria-hidden="true">
            <div
              className="studio-progress-fill"
              style={{ width: `${attendancePct}%` }}
            />
          </div>
          {totalGuests > 0 && (
            <div className="studio-attendance-breakdown" data-testid="attendance-guests-breakdown">
              {t('scanner.headcount_breakdown', { guests: totalGuests })}
            </div>
          )}

          <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 700 }}>
            {t('scanner.recent_checkins')}
          </h3>

          {recentCheckIns.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
              {t('scanner.no_checkins')}
            </p>
          ) : (
            <div className="studio-recent-list">
              {recentCheckIns.map((entry) => (
                <div key={entry.id} className="studio-recent-row">
                  <strong>✓ {entry.name}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="studio-source-badge">
                      {entry.source === 'manual'
                        ? t('scanner.source_manual')
                        : t('scanner.source_qr')}
                    </span>
                    {entry.time && (
                      <span style={{ fontSize: '11px', color: 'var(--ps-text-muted)' }}>
                        {entry.time}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Event Attendance Roster & CSV Export */}
      <div className="studio-card studio-roster-card" style={{ marginTop: '20px' }}>
        <div className="studio-roster-header">
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700 }}>
              {t('scanner.roster_title')}
            </h2>
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--ps-text-muted)' }}>
              {selectedEvent?.title || ''}
            </p>
          </div>
          <div className="studio-roster-controls">
            <div className="studio-analytics-ranges" role="group" aria-label={t('scanner.roster_title')}>
              {[
                { key: 'all', label: t('scanner.filter_all') },
                { key: 'checked_in', label: t('scanner.filter_checked_in') },
                { key: 'not_arrived', label: t('scanner.filter_not_arrived') },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`studio-analytics-range-pill ${rosterFilter === f.key ? 'active' : ''}`}
                  onClick={() => setRosterFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="studio-export-csv-btn"
              onClick={handleExportCsv}
              disabled={attendees.length === 0}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t('scanner.export_csv')}</span>
            </button>
          </div>
        </div>

        {filteredRoster.length === 0 ? (
          <p className="studio-analytics-empty">{t('scanner.roster_empty')}</p>
        ) : (
          <div className="studio-roster-list">
            {filteredRoster.map((member) => {
              const displayName = member.name || member.username || `Member #${member.id}`;
              return (
                <div key={member.id} className="studio-roster-row">
                  <div className="studio-roster-member">
                    <strong>
                      {displayName}
                      {(member.guest_count || 0) > 0 && (
                        <span className="studio-guest-pill">
                          {t('scanner.guest_badge', { count: member.guest_count })}
                        </span>
                      )}
                      {member.registration_status === 'waitlisted' && (
                        <span className="studio-waitlist-pill">
                          {t('scanner.waitlisted_badge')}
                        </span>
                      )}
                    </strong>
                    <span className="studio-roster-sub">
                      {member.username ? `@${member.username}` : ''}
                      {member.phone ? ` • ${member.phone}` : ''}
                    </span>
                  </div>
                  <div className="studio-roster-actions">
                    <span
                      className={`studio-roster-badge ${member.checked_in ? 'checked' : 'pending'}`}
                    >
                      {member.checked_in
                        ? t('scanner.filter_checked_in')
                        : t('scanner.status_not_arrived')}
                    </span>
                    <button
                      type="button"
                      className="studio-roster-toggle-btn"
                      disabled={togglingUserId === member.id}
                      onClick={() => handleToggleRosterCheckIn(member)}
                    >
                      {member.checked_in ? t('scanner.mark_undo') : t('scanner.mark_checked_in')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default StudioQrScanner;
