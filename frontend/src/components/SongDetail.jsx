import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Download,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { formatKeyOffset, transposeLyrics } from '../utils/chordTransposer';

function SongDetail({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [semitones, setSemitones] = useState(0);
  const [fontSize, setFontSize] = useState(16);
  const [stageMode, setStageMode] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const { id } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSong = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/songs/${id}`);
        if (response.ok) {
          const data = await response.json();
          setSong(data);
        }
      } catch (error) {
        console.error('Error fetching song:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchSong();
  }, [id, BASE_URL]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this song?')) return;
    try {
      const response = await fetch(`${BASE_URL}/api/songs/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) navigate('/worship/songs');
    } catch (error) {
      console.error('Error deleting song:', error);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setShareMsg(t('songs.link_copied'));
      setTimeout(() => setShareMsg(''), 2000);
    } catch (error) {
      console.error('Error copying link:', error);
    }
  };

  const getYoutubeEmbedUrl = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? `https://www.youtube.com/embed/${match[2]}` : null;
  };

  const getMimeFromUrl = (url) => {
    try {
      const params = new URLSearchParams(url.split('?')[1] || '');
      return decodeURIComponent(params.get('type') || '');
    } catch {
      return '';
    }
  };

  const isImage = (url) => {
    if (!url) return false;
    const mime = getMimeFromUrl(url);
    if (mime) return mime.startsWith('image/');
    return /\.(jpg|jpeg|png|webp|avif|gif|svg)$/i.test(url) && !url.includes('download=1');
  };

  const isPdf = (url) => {
    if (!url) return false;
    const mime = getMimeFromUrl(url);
    if (mime) return mime === 'application/pdf';
    return /\.pdf$/i.test(url);
  };

  const isOfficeDoc = (url) => {
    if (!url) return false;
    const mime = getMimeFromUrl(url);
    if (mime) {
      return [
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ].includes(mime);
    }
    return /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(url);
  };

  const getInlineUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${BASE_URL}${url.replace('&download=1', '').replace('?download=1&', '?').replace('?download=1', '')}`;
  };

  const renderMusicSheetPreview = (url) => {
    const fullInlineUrl = getInlineUrl(url);
    if (isImage(url)) {
      return (
        <div style={{ textAlign: 'center', marginTop: '10px' }}>
          <img
            src={fullInlineUrl}
            alt="Music Sheet"
            style={{ maxWidth: '100%', height: 'auto', borderRadius: '8px', border: '1px solid #eee' }}
          />
        </div>
      );
    }
    if (isPdf(url)) {
      return (
        <div style={{ marginTop: '10px', width: '100%', height: '600px', border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden' }}>
          <iframe src={fullInlineUrl} width="100%" height="100%" style={{ border: 'none' }} title="Music Sheet PDF" />
        </div>
      );
    }
    if (isOfficeDoc(url)) {
      const encodedUrl = encodeURIComponent(fullInlineUrl);
      const viewerUrl = `https://docs.google.com/gview?url=${encodedUrl}&embedded=true`;
      return (
        <div style={{ marginTop: '10px', width: '100%', height: '600px', border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden' }}>
          <iframe src={viewerUrl} width="100%" height="100%" style={{ border: 'none' }} title="Music Sheet Document" />
        </div>
      );
    }
    return (
      <div style={{ padding: '16px', background: '#f8f9fa', borderRadius: '8px', textAlign: 'center', marginTop: '10px' }}>
        <p style={{ margin: '0 0 10px 0', color: '#666', fontSize: '13px' }}>Preview not available for this file type.</p>
        <a
          href={fullInlineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ps-profile-primary-btn"
          style={{ textDecoration: 'none' }}
        >
          Open Music Sheet
        </a>
      </div>
    );
  };

  const handleDownload = async (e, sheetUrl, sheetName) => {
    e.preventDefault();
    const targetUrl = sheetUrl || song.music_sheet_url;
    if (!targetUrl) return;

    const fetchUrl = targetUrl.startsWith('http') ? targetUrl : `${BASE_URL}${targetUrl}`;
    try {
      const response = await fetch(fetchUrl);
      if (!response.ok) throw new Error('Network response was not ok');
      const blob = await response.blob();

      let filename = sheetName || targetUrl.split('/').pop().split('?')[0];
      try {
        filename = decodeURIComponent(filename);
      } catch {
        // ignore
      }

      if (window.showSaveFilePicker) {
        try {
          const handle = await window.showSaveFilePicker({ suggestedName: filename });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          return;
        } catch (err) {
          if (err.name === 'AbortError') return;
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 100);
    } catch (error) {
      console.error('Download failed:', error);
      window.open(fetchUrl, '_blank');
    }
  };

  if (loading) {
    return (
      <div className="song-detail-ps">
        <div className="teaching-card">Loading...</div>
      </div>
    );
  }
  if (!song) {
    return (
      <div className="song-detail-ps">
        <div className="teaching-card">{t('songs.not_found')}</div>
      </div>
    );
  }

  const transposedLyrics = transposeLyrics(song.lyrics || '', semitones);
  const sheets =
    Array.isArray(song.music_sheet_files) && song.music_sheet_files.length > 0
      ? song.music_sheet_files
      : song.music_sheet_url
        ? [{ name: 'Music Sheet', url: song.music_sheet_url, type: '' }]
        : [];

  return (
    <div className={`song-detail-ps ${stageMode ? 'song-stage-mode' : ''}`}>
      <div className="song-detail-ps-topbar no-print">
        <button
          type="button"
          onClick={() => navigate('/worship/songs')}
          className="ps-profile-outline-btn"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{t('songs.back_to_list')}</span>
        </button>

        <div className="song-detail-ps-actions">
          <button
            type="button"
            onClick={handleShare}
            className="ps-profile-outline-btn"
            title={t('teaching.share_notes')}
            aria-label={t('teaching.share_notes')}
          >
            <Share2 size={15} aria-hidden="true" />
          </button>
          {token && (
            <>
              <button
                type="button"
                onClick={() => navigate(`/worship/songs/${id}/edit`)}
                className="ps-profile-outline-btn"
                title="Edit"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="ps-profile-outline-btn"
                style={{ color: 'var(--ps-danger)' }}
                title="Delete"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {shareMsg && (
        <div className="ps-profile-alert success no-print" role="status">
          {shareMsg}
        </div>
      )}

      {!stageMode && song.image_url && (
        <div
          className="song-detail-ps-cover no-print"
          style={{
            backgroundImage: `url(${
              song.image_url.startsWith('http') ? song.image_url : `${BASE_URL}${song.image_url}`
            })`,
          }}
        />
      )}

      <section className="song-detail-ps-header">
        <h1 className="song-detail-ps-title">{song.title}</h1>
        <p className="song-detail-ps-meta">
          {t('songs.by_author')} {song.author || t('songs.unknown_author')} •{' '}
          {song.locale === 'zh' ? t('songs.lang_zh') : t('songs.lang_en')}
        </p>
      </section>

      {/* Chord Key Transposer, Font Size & Stage/Print Toolbar */}
      <section className="song-toolbar no-print" aria-label={t('songs.transposer_label')}>
        <div className="song-toolbar-group">
          <span className="song-toolbar-label">{t('songs.transposer_label')}</span>
          <div className="song-stepper">
            <button
              type="button"
              className="song-stepper-btn"
              onClick={() => setSemitones((s) => s - 1)}
              aria-label="Transpose down"
            >
              -1
            </button>
            <span className="song-stepper-val" data-testid="transpose-offset">
              {semitones === 0 ? t('songs.original_key') : formatKeyOffset(semitones)}
            </span>
            <button
              type="button"
              className="song-stepper-btn"
              onClick={() => setSemitones((s) => s + 1)}
              aria-label="Transpose up"
            >
              +1
            </button>
            {semitones !== 0 && (
              <button
                type="button"
                className="song-stepper-reset"
                onClick={() => setSemitones(0)}
                title={t('songs.reset_key')}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t('songs.reset_key')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="song-toolbar-group">
          <span className="song-toolbar-label">{t('songs.font_size')}</span>
          <div className="song-stepper">
            <button
              type="button"
              className="song-stepper-btn"
              onClick={() => setFontSize((f) => Math.max(13, f - 2))}
              aria-label="Decrease font size"
            >
              A-
            </button>
            <span className="song-stepper-val">{fontSize}px</span>
            <button
              type="button"
              className="song-stepper-btn"
              onClick={() => setFontSize((f) => Math.min(26, f + 2))}
              aria-label="Increase font size"
            >
              A+
            </button>
          </div>
        </div>

        <div className="song-toolbar-group">
          <button
            type="button"
            className={`ps-pill-btn ${stageMode ? 'active' : ''}`}
            onClick={() => setStageMode((m) => !m)}
            aria-pressed={stageMode}
          >
            {stageMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span style={{ marginLeft: '5px' }}>
              {stageMode ? t('songs.exit_stage') : t('songs.stage_view')}
            </span>
          </button>
          <button
            type="button"
            className="ps-pill-btn"
            onClick={() => window.print?.()}
          >
            <Printer size={13} />
            <span style={{ marginLeft: '5px' }}>{t('songs.print_sheet')}</span>
          </button>
        </div>
      </section>

      {!stageMode && song.video_url && getYoutubeEmbedUrl(song.video_url) && (
        <div className="song-video-wrap no-print">
          <iframe
            src={getYoutubeEmbedUrl(song.video_url)}
            frameBorder="0"
            allowFullScreen
            title="Song Video"
          />
        </div>
      )}

      {song.lyrics && (
        <section className="teaching-card song-lyrics-card">
          <h2 className="song-section-heading">{t('songs.lyrics_chords')}</h2>
          <pre
            className="song-lyrics-pre"
            data-testid="song-lyrics-body"
            style={{ fontSize: `${fontSize}px` }}
          >
            {transposedLyrics}
          </pre>
        </section>
      )}

      {!stageMode && sheets.length > 0 && (
        <section className="song-sheets-section no-print">
          <h2 className="song-section-heading">{t('songs.music_sheets')}</h2>
          {sheets.map((sheet, idx) => (
            <div key={idx} className="teaching-card" style={{ marginBottom: '12px' }}>
              <div className="song-sheet-row-head">
                <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
                  {sheet.name || `Sheet ${idx + 1}`}
                </h3>
                <a
                  href={sheet.url.startsWith('http') ? sheet.url : `${BASE_URL}${sheet.url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ps-profile-outline-btn"
                  style={{ textDecoration: 'none' }}
                  onClick={(e) => {
                    e.preventDefault();
                    handleDownload(e, sheet.url, sheet.name);
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{t('songs.download')}</span>
                </a>
              </div>
              {renderMusicSheetPreview(sheet.url)}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default SongDetail;
