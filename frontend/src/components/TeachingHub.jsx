import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Play, FileText } from 'lucide-react';
import SongList from './SongList';
import { getYouTubeEmbedUrl, isSafeExternalUrl } from '../utils/mediaUrls';

function TeachingHub({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [activeView, setActiveView] = useState('sermons');
  const [teachings, setTeachings] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [setlistSongs, setSetlistSongs] = useState([]);
  const [fallbackSongs, setFallbackSongs] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const activeTeaching =
    teachings.find((item) => String(item.id) === String(selectedId)) || teachings[0] || null;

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
    activeTeaching && isSafeExternalUrl(activeTeaching.pdf_url) ? activeTeaching.pdf_url : null;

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
      ) : !activeTeaching ? (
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
          {teachings.length > 1 && (
            <div className="teaching-selector-strip" aria-label="Select teaching">
              {teachings.map((item) => (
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
    </div>
  );
}

export default TeachingHub;
