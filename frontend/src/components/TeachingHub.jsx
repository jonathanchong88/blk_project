import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Play, FileText, Bookmark, ChevronDown, ChevronUp, Copy, Share2, Check, Cloud } from 'lucide-react';
import SongList from './SongList';
import { getYouTubeEmbedUrl, isSafeExternalUrl } from '../utils/mediaUrls';

const BOOKMARKS_STORAGE_KEY = 'ps_teaching_bookmarks';

function readStoredBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function readStoredNote(teachingId) {
  if (!teachingId) return '';
  try {
    return localStorage.getItem(`ps_sermon_notes_${teachingId}`) || '';
  } catch {
    return '';
  }
}

function TeachingHub({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [activeView, setActiveView] = useState('sermons');
  const [teachings, setTeachings] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [setlistSongs, setSetlistSongs] = useState([]);
  const [fallbackSongs, setFallbackSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bookmarkFilter, setBookmarkFilter] = useState('all'); // 'all' | 'saved'
  const [seriesFilter, setSeriesFilter] = useState('all');
  const [bookmarkedIds, setBookmarkedIds] = useState(() => readStoredBookmarks());
  const [notesOpen, setNotesOpen] = useState(true);
  const [personalNote, setPersonalNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);
  const syncTimerRef = useRef(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch(`${BASE_URL}/api/teachings`)
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/songs`)
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ]).then(([teachingData, songsData]) => {
      if (!active) return;
      const list = Array.isArray(teachingData) ? teachingData : [];
      setTeachings(list);
      if (list.length > 0) setSelectedId(list[0].id);
      setFallbackSongs(Array.isArray(songsData) ? songsData.slice(0, 5) : []);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [BASE_URL]);

  useEffect(() => {
    let active = true;
    if (!token) {
      setCloudSynced(false);
      return;
    }

    fetch(`${BASE_URL}/api/teachings/notes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.bookmarks)) {
          const normalized = data.bookmarks.map(String);
          setBookmarkedIds(normalized);
          try {
            localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(normalized));
          } catch {
            // ignore storage errors
          }
        }
        if (data.notes && typeof data.notes === 'object') {
          for (const [tid, text] of Object.entries(data.notes)) {
            try {
              localStorage.setItem(`ps_sermon_notes_${tid}`, String(text || ''));
            } catch {
              // ignore storage errors
            }
          }
          if (selectedId && data.notes[String(selectedId)] !== undefined) {
            setPersonalNote(String(data.notes[String(selectedId)] || ''));
          }
        }
        setCloudSynced(true);
      })
      .catch(() => {
        if (active) setCloudSynced(false);
      });

    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  const seriesList = [...new Set(teachings.map((item) => (item.series_name || '').trim()).filter(Boolean))];

  const filteredTeachings = teachings.filter((item) => {
    if (bookmarkFilter === 'saved' && !bookmarkedIds.includes(String(item.id))) return false;
    if (seriesFilter !== 'all' && (item.series_name || '').trim() !== seriesFilter) return false;
    return true;
  });

  const activeTeaching =
    filteredTeachings.find((item) => String(item.id) === String(selectedId)) ||
    filteredTeachings[0] ||
    null;

  useEffect(() => {
    setPersonalNote(readStoredNote(activeTeaching?.id));
    setNoteSaved(false);
    setCopiedNote(false);
  }, [activeTeaching?.id]);

  const toggleBookmark = (teachingId) => {
    const idStr = String(teachingId);
    setBookmarkedIds((prev) => {
      const next = prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr];
      try {
        localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      if (token) {
        fetch(`${BASE_URL}/api/teachings/notes`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ bookmarks: next }),
        })
          .then((res) => {
            if (res.ok) setCloudSynced(true);
          })
          .catch(() => {});
      }
      return next;
    });
  };

  const handlePersonalNoteChange = (value) => {
    setPersonalNote(value);
    if (!activeTeaching?.id) return;
    const tid = activeTeaching.id;
    try {
      localStorage.setItem(`ps_sermon_notes_${tid}`, value);
      setNoteSaved(true);
    } catch {
      // ignore storage errors
    }
    if (token) {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        fetch(`${BASE_URL}/api/teachings/notes`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ teaching_id: tid, note: value }),
        })
          .then((res) => {
            if (res.ok) setCloudSynced(true);
          })
          .catch(() => {});
      }, 300);
    }
  };

  const handleCopyPersonalNote = async () => {
    const textToCopy = personalNote.trim() || activeTeaching?.notes || '';
    if (!textToCopy) return;
    try {
      await navigator.clipboard?.writeText(textToCopy);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareNote = async () => {
    const shareText = `${activeTeaching?.title || 'Sermon Notes'}\n\n${personalNote.trim() || activeTeaching?.notes || ''}`.trim();
    try {
      if (navigator.share) {
        await navigator.share({ title: activeTeaching?.title || 'Power Station', text: shareText });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setCopiedNote(true);
        setTimeout(() => setCopiedNote(false), 1800);
      }
    } catch {
      // ignore share cancel
    }
  };

  useEffect(() => {
    let active = true;
    setIsPlaying(false);

    if (!activeTeaching?.linked_event_id) {
      setSetlistSongs([]);
      return;
    }

    fetch(`${BASE_URL}/api/events/setlist?event_id=${activeTeaching.linked_event_id}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active && Array.isArray(data)) {
          setSetlistSongs(data);
        }
      })
      .catch(() => {
        if (active) setSetlistSongs([]);
      });

    return () => {
      active = false;
    };
  }, [activeTeaching?.id, activeTeaching?.linked_event_id, BASE_URL]);

  const embedUrl = activeTeaching ? getYouTubeEmbedUrl(activeTeaching.youtube_url) : null;
  const safePdfUrl =
    activeTeaching && isSafeExternalUrl(activeTeaching.pdf_url)
      ? activeTeaching.pdf_url.startsWith('/')
        ? `${BASE_URL}${activeTeaching.pdf_url}`
        : activeTeaching.pdf_url
      : null;

  const displayedSongs =
    setlistSongs.length > 0
      ? setlistSongs.map((entry) => ({
          id: entry.song?.id || entry.song_id || entry.id,
          title: entry.song?.title || entry.title || 'Worship Song',
          keyNote: entry.key_note || '',
        }))
      : fallbackSongs.map((song) => ({
          id: song.id,
          title: song.title,
          keyNote: song.key_note || '',
        }));

  return (
    <div className="teaching-hub">
      <div className="ps-events-pills" role="tablist" aria-label="Teaching views">
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'sermons'}
          className={`ps-pill-btn ${activeView === 'sermons' ? 'active' : ''}`}
          onClick={() => setActiveView('sermons')}
        >
          {t('teaching.tab_sermons')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'songs'}
          className={`ps-pill-btn ${activeView === 'songs' ? 'active' : ''}`}
          onClick={() => setActiveView('songs')}
        >
          {t('teaching.tab_songs')}
        </button>
      </div>

      {activeView === 'songs' ? (
        <SongList token={token} BASE_URL={BASE_URL} />
      ) : loading ? (
        <div className="teaching-card" style={{ textAlign: 'center', color: 'var(--ps-text-muted)' }}>
          Loading...
        </div>
      ) : teachings.length === 0 ? (
        <div className="teaching-card" style={{ textAlign: 'center', color: 'var(--ps-text-muted)' }}>
          <p style={{ margin: '0 0 12px 0' }}>{t('teaching.no_teachings')}</p>
          <button
            type="button"
            className="ps-rsvp-btn"
            onClick={() => setActiveView('songs')}
          >
            {t('teaching.tab_songs')}
          </button>
        </div>
      ) : (
        <>
          <div className="teaching-filter-bar">
            <div className="teaching-filter-pills" role="group" aria-label={t('teaching.filter_all')}>
              <button
                type="button"
                className={`ps-pill-btn ${bookmarkFilter === 'all' ? 'active' : ''}`}
                onClick={() => setBookmarkFilter('all')}
              >
                {t('teaching.filter_all')}
              </button>
              <button
                type="button"
                className={`ps-pill-btn ${bookmarkFilter === 'saved' ? 'active' : ''}`}
                onClick={() => setBookmarkFilter('saved')}
              >
                {t('teaching.filter_saved')} ({bookmarkedIds.length})
              </button>
            </div>
            {activeTeaching && (
              <button
                type="button"
                className={`teaching-bookmark-btn ${
                  bookmarkedIds.includes(String(activeTeaching.id)) ? 'saved' : ''
                }`}
                onClick={() => toggleBookmark(activeTeaching.id)}
                aria-pressed={bookmarkedIds.includes(String(activeTeaching.id))}
              >
                <Bookmark
                  size={14}
                  fill={bookmarkedIds.includes(String(activeTeaching.id)) ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>
                  {bookmarkedIds.includes(String(activeTeaching.id))
                    ? t('teaching.bookmarked')
                    : t('teaching.bookmark')}
                </span>
              </button>
            )}
          </div>

            {seriesList.length > 0 && (
              <div className="teaching-series-bar" role="group" aria-label={t('teaching.series_all')}>
                <button
                  type="button"
                  className={`teaching-series-pill ${seriesFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setSeriesFilter('all')}
                >
                  {t('teaching.series_all')}
                </button>
                {seriesList.map((series) => (
                  <button
                    key={series}
                    type="button"
                    className={`teaching-series-pill ${seriesFilter === series ? 'active' : ''}`}
                    onClick={() => setSeriesFilter(series)}
                  >
                    {series}
                  </button>
                ))}
              </div>
            )}

          {!activeTeaching ? (
            <div className="teaching-card" style={{ textAlign: 'center', color: 'var(--ps-text-muted)' }}>
              <p style={{ margin: '0 0 12px 0' }}>{t('teaching.no_saved')}</p>
              <button
                type="button"
                className="ps-rsvp-btn"
                onClick={() => setBookmarkFilter('all')}
              >
                {t('teaching.show_all')}
              </button>
            </div>
          ) : (
            <>
              {filteredTeachings.length > 1 && (
                <div className="teaching-selector-strip" aria-label="Select teaching">
                  {filteredTeachings.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ps-pill-btn ${String(item.id) === String(activeTeaching.id) ? 'active' : ''}`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}

          {/* Featured YouTube Sermon Card */}
          <section className="teaching-video-card" aria-label="Featured sermon">
            {isPlaying && embedUrl ? (
              <iframe
                title={activeTeaching.title}
                src={embedUrl}
                className="teaching-video-iframe"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <>
                <span className="teaching-youtube-badge">
                  YOUTUBE{activeTeaching.duration ? ` • ${activeTeaching.duration}` : ''}
                </span>
                {embedUrl ? (
                  <button
                    type="button"
                    className="teaching-play-btn"
                    onClick={() => setIsPlaying(true)}
                    aria-label={t('teaching.play_sermon')}
                  >
                    <Play size={22} fill="currentColor" aria-hidden="true" />
                  </button>
                ) : (
                  <div style={{ height: '32px' }} />
                )}
                <h2 className="teaching-video-title">
                  {activeTeaching.title}
                  {activeTeaching.speaker ? ` • ${activeTeaching.speaker}` : ''}
                </h2>
              </>
            )}
          </section>

          {/* Small Group Study Guide PDF */}
          {safePdfUrl && (
            <section className="teaching-card teaching-pdf-card">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px' }}>
                  <FileText size={15} aria-hidden="true" />
                  <span>{activeTeaching.pdf_label || t('teaching.study_guide')}</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--ps-text-muted)', marginTop: '3px' }}>
                  {t('teaching.study_guide_sub')}
                </div>
              </div>
              <a
                href={safePdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="teaching-pdf-btn"
              >
                {t('teaching.open_pdf')}
              </a>
            </section>
          )}

          {/* Sermon Notes */}
          <section className="teaching-card">
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
              {t('teaching.sermon_notes')}
            </h3>
            <p className="teaching-notes-body">
              {activeTeaching.notes?.trim() ? activeTeaching.notes : t('teaching.no_notes')}
            </p>
          </section>

          {/* Collapsible Personal Sermon Notes */}
          <section className="teaching-card teaching-personal-notes-card">
            <button
              type="button"
              className="teaching-personal-notes-toggle"
              onClick={() => setNotesOpen((v) => !v)}
              aria-expanded={notesOpen}
            >
              <span style={{ fontSize: '14px', fontWeight: 700 }}>
                {t('teaching.my_notes_title')}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {token && cloudSynced && (
                  <span className="teaching-sync-pill" data-testid="cloud-sync-badge">
                    <Cloud size={11} aria-hidden="true" />
                    {t('teaching.cloud_synced')}
                  </span>
                )}
                {noteSaved && (
                  <span className="teaching-saved-indicator">
                    <Check size={12} aria-hidden="true" />
                    {t('teaching.my_notes_saved')}
                  </span>
                )}
                {notesOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </button>

            {notesOpen && (
              <div className="teaching-personal-notes-body">
                <textarea
                  className="teaching-personal-textarea"
                  rows={4}
                  value={personalNote}
                  onChange={(e) => handlePersonalNoteChange(e.target.value)}
                  placeholder={t('teaching.my_notes_placeholder')}
                  aria-label={t('teaching.my_notes_title')}
                />
                <div className="teaching-personal-notes-actions">
                  <button
                    type="button"
                    className="teaching-note-action-btn"
                    onClick={handleCopyPersonalNote}
                  >
                    {copiedNote ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedNote ? t('teaching.copied_notes') : t('teaching.copy_notes')}</span>
                  </button>
                  <button
                    type="button"
                    className="teaching-note-action-btn"
                    onClick={handleShareNote}
                  >
                    <Share2 size={13} />
                    <span>{t('teaching.share_notes')}</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Sunday Setlist & Chords */}
          <section className="teaching-card">
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
              {t('teaching.setlist_chords')}
            </h3>
            {displayedSongs.length === 0 ? (
              <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: 'var(--ps-text-muted)' }}>
                {t('teaching.no_songs')}
              </p>
            ) : (
              <div className="teaching-setlist-list">
                {displayedSongs.map((song) => (
                  <Link
                    key={song.id}
                    to={`/worship/songs/${song.id}`}
                    className="teaching-song-row"
                  >
                    <span className="teaching-song-title">{song.title}</span>
                    {song.keyNote && (
                      <span className="teaching-key-badge">Key: {song.keyNote}</span>
                    )}
                    <span className="teaching-chords-link">{t('teaching.chords_link')}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default TeachingHub;
