import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import WelcomeManager from './WelcomeManager';
import { getTeachingResourceSummary } from '../utils/mediaUrls';

const EMPTY_FORM = {
  id: null,
  title: '',
  speaker: '',
  sermon_date: new Date().toISOString().slice(0, 10),
  duration: '',
  youtube_url: '',
  pdf_url: '',
  linked_event_id: '',
  notes: '',
};

function StudioCmsManager({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('teachings');
  const [teachings, setTeachings] = useState([]);
  const [events, setEvents] = useState([]);
  const [newsList, setNewsList] = useState([]);
  const [albumCount, setAlbumCount] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let active = true;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    Promise.all([
      fetch(`${BASE_URL}/api/teachings?include_drafts=1`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/events`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/news`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/gallery?page=1&limit=12`, { headers })
        .then((res) => (res.ok ? res.json() : { total: 0 }))
        .catch(() => ({ total: 0 })),
    ]).then(([teachingsData, eventsData, newsData, galleryData]) => {
      if (!active) return;
      setTeachings(Array.isArray(teachingsData) ? teachingsData : []);
      setEvents(Array.isArray(eventsData) ? eventsData : []);
      setNewsList(Array.isArray(newsData) ? newsData : []);
      setAlbumCount(galleryData?.total || 0);
    });

    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  const handleSelectTeaching = (item) => {
    setForm({
      id: item.id,
      title: item.title || '',
      speaker: item.speaker || '',
      sermon_date: item.sermon_date || new Date().toISOString().slice(0, 10),
      duration: item.duration || '',
      youtube_url: item.youtube_url || '',
      pdf_url: item.pdf_url || '',
      linked_event_id: item.linked_event_id || '',
      notes: item.notes || '',
    });
    setFeedback(null);
  };

  const handleNewContent = () => {
    setActiveTab('teachings');
    setForm({ ...EMPTY_FORM, sermon_date: new Date().toISOString().slice(0, 10) });
    setFeedback(null);
  };

  const handleSave = async (status) => {
    if (!form.title.trim()) return;
    setSaving(true);
    setFeedback(null);

    const isEditing = Boolean(form.id);
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(`${BASE_URL}/api/teachings`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...form,
          status,
        }),
      });

      if (!res.ok) throw new Error('Save failed');
      const saved = await res.json();

      setTeachings((prev) => {
        if (isEditing) {
          return prev.map((item) => (String(item.id) === String(saved.id) ? saved : item));
        }
        return [saved, ...prev];
      });

      setForm((prev) => ({ ...prev, id: saved.id }));
      setFeedback({
        type: 'success',
        text: status === 'draft' ? t('cms.saved_draft') : t('cms.published_success'),
      });
    } catch (err) {
      console.error('Failed to save teaching:', err);
      setFeedback({ type: 'error', text: t('cms.save_error') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <div className="studio-scanner-header">
        <div className="studio-page-header" style={{ marginBottom: 0 }}>
          <h1>{t('cms.header_title')}</h1>
          <p>{t('cms.header_desc')}</p>
        </div>
        <button type="button" className="ps-rsvp-btn" onClick={handleNewContent}>
          {t('cms.new_content')}
        </button>
      </div>

      <div className="studio-cms-tabs" role="tablist" aria-label="CMS sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'teachings'}
          className={`studio-cms-tab ${activeTab === 'teachings' ? 'active' : ''}`}
          onClick={() => setActiveTab('teachings')}
        >
          {t('cms.tab_teachings')} ({teachings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'news'}
          className={`studio-cms-tab ${activeTab === 'news' ? 'active' : ''}`}
          onClick={() => setActiveTab('news')}
        >
          {t('cms.tab_news')} ({newsList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'albums'}
          className={`studio-cms-tab ${activeTab === 'albums' ? 'active' : ''}`}
          onClick={() => setActiveTab('albums')}
        >
          {t('cms.tab_albums')} ({albumCount})
        </button>
      </div>

      {activeTab === 'teachings' && (
        <div className="studio-cms-grid">
          {/* Left: Recent Teachings List */}
          <div className="studio-cms-list-card">
            <h2 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700 }}>
              {t('cms.recent_teachings')}
            </h2>

            {teachings.length === 0 ? (
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
                {t('cms.empty_teachings')}
              </p>
            ) : (
              teachings.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`studio-cms-item ${String(form.id) === String(item.id) ? 'selected' : ''}`}
                  onClick={() => handleSelectTeaching(item)}
                >
                  <div className="studio-cms-item-top">
                    <strong style={{ fontSize: '14px' }}>{item.title}</strong>
                    <span className={`studio-status-pill ${item.status === 'draft' ? 'draft' : 'published'}`}>
                      {item.status === 'draft' ? t('cms.status_draft') : t('cms.status_published')}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--ps-text-muted)' }}>
                    {item.sermon_date || ''}
                    {item.speaker ? ` • ${item.speaker}` : ''}
                  </div>
                  <span className="studio-resource-pill">
                    {getTeachingResourceSummary(item)}
                  </span>
                </button>
              ))
            )}
          </div>

          {/* Right: Edit / Publish Teaching Form */}
          <div className="studio-cms-editor-card">
            <h2 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 700 }}>
              {t('cms.editor_title')}
            </h2>

            <div className="studio-cms-field">
              <label htmlFor="cms-title">{t('cms.field_title')}</label>
              <input
                id="cms-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Walking in Unshakeable Hope 走在不动摇的盼望中"
              />
            </div>

            <div className="studio-cms-row-2">
              <div className="studio-cms-field">
                <label htmlFor="cms-speaker">{t('cms.field_speaker')}</label>
                <input
                  id="cms-speaker"
                  type="text"
                  value={form.speaker}
                  onChange={(e) => setForm((f) => ({ ...f, speaker: e.target.value }))}
                  placeholder="Ps. Daniel Tan"
                />
              </div>
              <div className="studio-cms-field">
                <label htmlFor="cms-duration">{t('cms.field_duration')}</label>
                <input
                  id="cms-duration"
                  type="text"
                  value={form.duration}
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                  placeholder="42:18"
                />
              </div>
            </div>

            <div className="studio-cms-field">
              <label htmlFor="cms-youtube">{t('cms.field_youtube')}</label>
              <input
                id="cms-youtube"
                type="url"
                value={form.youtube_url}
                onChange={(e) => setForm((f) => ({ ...f, youtube_url: e.target.value }))}
                placeholder="https://youtu.be/..."
              />
            </div>

            <div className="studio-cms-field">
              <label htmlFor="cms-pdf">{t('cms.field_pdf')}</label>
              <input
                id="cms-pdf"
                type="url"
                value={form.pdf_url}
                onChange={(e) => setForm((f) => ({ ...f, pdf_url: e.target.value }))}
                placeholder="https://drive.google.com/file/d/..."
              />
            </div>

            <div className="studio-cms-field">
              <label htmlFor="cms-setlist">{t('cms.field_setlist')}</label>
              <select
                id="cms-setlist"
                value={form.linked_event_id}
                onChange={(e) => setForm((f) => ({ ...f, linked_event_id: e.target.value }))}
              >
                <option value="">{t('cms.field_setlist_none')}</option>
                {events.map((ev) => (
                  <option key={ev.id} value={String(ev.id)}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="studio-cms-field">
              <label htmlFor="cms-notes">{t('cms.field_notes')}</label>
              <textarea
                id="cms-notes"
                rows={4}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="1. Hope is anchored in God's promise..."
              />
            </div>

            {feedback && (
              <div className={`studio-scanner-banner ${feedback.type}`} role="status">
                {feedback.text}
              </div>
            )}

            <div className="studio-cms-actions">
              <button
                type="button"
                className="studio-btn-secondary"
                disabled={saving || !form.title.trim()}
                onClick={() => handleSave('draft')}
              >
                {t('cms.save_draft')}
              </button>
              <button
                type="button"
                className="ps-rsvp-btn"
                disabled={saving || !form.title.trim()}
                onClick={() => handleSave('published')}
              >
                {t('cms.publish_cta')}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'news' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="studio-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                {t('cms.tab_news')} ({newsList.length})
              </h2>
              <Link to="/studio/news/create" className="ps-rsvp-btn" style={{ textDecoration: 'none' }}>
                + {t('sidebar.news')}
              </Link>
            </div>
            {newsList.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ps-text-muted)', fontSize: '13px' }}>
                {t('news.empty')}
              </p>
            ) : (
              <div className="studio-recent-list">
                {newsList.map((item) => (
                  <div key={item.id} className="studio-recent-row">
                    <strong>{item.title}</strong>
                    <Link to={`/studio/news/${item.id}/edit`} className="teaching-chords-link">
                      {t('news.edit')} →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="studio-card">
            <WelcomeManager token={token} BASE_URL={BASE_URL} />
          </div>
        </div>
      )}

      {activeTab === 'albums' && (
        <div className="studio-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              {t('cms.tab_albums')} ({albumCount})
            </h2>
            <Link to="/gallery" className="ps-rsvp-btn" style={{ textDecoration: 'none' }}>
              Open Gallery →
            </Link>
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
            Photos synced from Google Drive appear live in the Client PWA Gallery tab.
          </p>
        </div>
      )}
    </section>
  );
}

export default StudioCmsManager;
