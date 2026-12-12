import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import WelcomeManager from './WelcomeManager';
import { getTeachingResourceSummary } from '../utils/mediaUrls';

const EMPTY_TEACHING_FORM = {
  id: null,
  title: '',
  series_name: '',
  speaker: '',
  sermon_date: new Date().toISOString().slice(0, 10),
  duration: '',
  youtube_url: '',
  pdf_url: '',
  pdf_label: '',
  linked_event_id: '',
  notes: '',
};

const EMPTY_NEWS_FORM = {
  id: null,
  title: '',
  date_from: new Date().toISOString().slice(0, 10),
  date_to: '',
  description: '',
};

const EMPTY_ALBUM_FORM = {
  title: '',
  category: 'Sunday',
  album_date: new Date().toISOString().slice(0, 10),
  drive_folder_id: '',
};

function StudioCmsManager({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('teachings');

  // Teachings state
  const [teachings, setTeachings] = useState([]);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_TEACHING_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // News state
  const [newsList, setNewsList] = useState([]);
  const [newsForm, setNewsForm] = useState(EMPTY_NEWS_FORM);
  const [notifySubscribers, setNotifySubscribers] = useState(true);
  const [newsSaving, setNewsSaving] = useState(false);
  const [newsFeedback, setNewsFeedback] = useState(null);

  // Albums state
  const [albums, setAlbums] = useState([]);
  const [albumCount, setAlbumCount] = useState(0);
  const [albumForm, setAlbumForm] = useState(EMPTY_ALBUM_FORM);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [albumPhotos, setAlbumPhotos] = useState([]);
  const [albumSaving, setAlbumSaving] = useState(false);
  const [albumFeedback, setAlbumFeedback] = useState(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const photoInputRef = useRef(null);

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
      fetch(`${BASE_URL}/api/news?include_drafts=1`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/gallery?page=1&limit=24`, { headers })
        .then((res) => (res.ok ? res.json() : { albums: [], total: 0 }))
        .catch(() => ({ albums: [], total: 0 })),
    ]).then(([teachingsData, eventsData, newsData, galleryData]) => {
      if (!active) return;
      setTeachings(Array.isArray(teachingsData) ? teachingsData : []);
      setEvents(Array.isArray(eventsData) ? eventsData : []);
      setNewsList(Array.isArray(newsData) ? newsData : []);

      const fetchedAlbums = Array.isArray(galleryData?.albums) ? galleryData.albums : [];
      setAlbums(fetchedAlbums);
      setAlbumCount(fetchedAlbums.length > 0 ? fetchedAlbums.length : galleryData?.total || 0);
      if (fetchedAlbums.length > 0) {
        setSelectedAlbum(fetchedAlbums[0]);
      } else if (Array.isArray(galleryData?.images)) {
        setAlbumPhotos(galleryData.images);
      }
    });

    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  // Fetch photos when selectedAlbum changes
  useEffect(() => {
    let active = true;
    if (!selectedAlbum) return;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    fetch(`${BASE_URL}/api/gallery?album_id=${selectedAlbum.id}&page=1&limit=24`, { headers })
      .then((res) => (res.ok ? res.json() : { images: [] }))
      .then((data) => {
        if (active) setAlbumPhotos(Array.isArray(data?.images) ? data.images : []);
      })
      .catch(() => {
        if (active) setAlbumPhotos([]);
      });
    return () => {
      active = false;
    };
  }, [selectedAlbum?.id, token, BASE_URL]);

  const handleSelectTeaching = (item) => {
    setForm({
      id: item.id,
      title: item.title || '',
      series_name: item.series_name || '',
      speaker: item.speaker || '',
      sermon_date: item.sermon_date || new Date().toISOString().slice(0, 10),
      duration: item.duration || '',
      youtube_url: item.youtube_url || '',
      pdf_url: item.pdf_url || '',
      pdf_label: item.pdf_label || '',
      linked_event_id: item.linked_event_id || '',
      notes: item.notes || '',
    });
    setFeedback(null);
  };

  const handleNewContent = () => {
    if (activeTab === 'news') {
      setNewsForm({ ...EMPTY_NEWS_FORM, date_from: new Date().toISOString().slice(0, 10) });
      setNewsFeedback(null);
    } else if (activeTab === 'albums') {
      setAlbumForm({ ...EMPTY_ALBUM_FORM, album_date: new Date().toISOString().slice(0, 10) });
      setAlbumFeedback(null);
    } else {
      setForm({ ...EMPTY_TEACHING_FORM, sermon_date: new Date().toISOString().slice(0, 10) });
      setFeedback(null);
    }
  };

  const handleStudyPdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setFeedback(null);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch(`${BASE_URL}/api/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          file: base64,
          filename: file.name,
          folder: 'teaching',
        }),
      });
      const uploaded = await res.json();
      if (!res.ok) throw new Error(uploaded.message || uploaded.error || 'Upload failed');
      setForm((f) => ({
        ...f,
        pdf_url: uploaded.url || f.pdf_url,
        pdf_label: uploaded.name || file.name,
      }));
      setFeedback({ type: 'success', text: `${file.name} uploaded` });
    } catch (err) {
      console.error('Study PDF upload failed:', err);
      setFeedback({ type: 'error', text: t('cms.save_error') });
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleSaveTeaching = async (status) => {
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
        body: JSON.stringify({ ...form, status }),
      });

      if (!res.ok) throw new Error('Save failed');
      const saved = await res.json();

      setTeachings((prev) =>
        isEditing
          ? prev.map((item) => (String(item.id) === String(saved.id) ? saved : item))
          : [saved, ...prev]
      );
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

  // News handlers
  const handleSelectNews = (item) => {
    setNewsForm({
      id: item.id,
      title: item.title || '',
      date_from: item.date_from ? String(item.date_from).slice(0, 10) : '',
      date_to: item.date_to ? String(item.date_to).slice(0, 10) : '',
      description: item.description || '',
    });
    setNewsFeedback(null);
  };

  const handleSaveNews = async (status) => {
    if (!newsForm.title.trim() || !newsForm.date_from) return;
    setNewsSaving(true);
    setNewsFeedback(null);

    const isEditing = Boolean(newsForm.id);
    const url = isEditing ? `${BASE_URL}/api/news/${newsForm.id}` : `${BASE_URL}/api/news`;
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newsForm.title.trim(),
          date_from: newsForm.date_from,
          date_to: newsForm.date_to || null,
          description: newsForm.description,
          status,
          notify_subscribers: status === 'published' ? notifySubscribers : false,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      const saved = await res.json();

      setNewsList((prev) =>
        isEditing
          ? prev.map((item) => (String(item.id) === String(saved.id) ? saved : item))
          : [saved, ...prev]
      );
      setNewsForm((prev) => ({ ...prev, id: saved.id }));
      setNewsFeedback({
        type: 'success',
        text: status === 'draft' ? t('cms.saved_draft') : t('cms.news_published_success'),
      });
    } catch (err) {
      console.error('Failed to save news:', err);
      setNewsFeedback({ type: 'error', text: t('cms.save_error') });
    } finally {
      setNewsSaving(false);
    }
  };

  const handleDeleteNews = async (newsId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/news/${newsId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      setNewsList((prev) => prev.filter((item) => String(item.id) !== String(newsId)));
      if (String(newsForm.id) === String(newsId)) {
        setNewsForm(EMPTY_NEWS_FORM);
      }
    } catch (err) {
      console.error('Failed to delete news:', err);
      setNewsFeedback({ type: 'error', text: t('cms.save_error') });
    }
  };

  // Albums handlers
  const handleCreateAlbum = async (e) => {
    e.preventDefault();
    if (!albumForm.title.trim()) return;
    setAlbumSaving(true);
    setAlbumFeedback(null);

    try {
      const res = await fetch(`${BASE_URL}/api/gallery`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create_album',
          title: albumForm.title.trim(),
          category: albumForm.category,
          album_date: albumForm.album_date,
          drive_folder_id: albumForm.drive_folder_id.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Create album failed');

      setAlbums((prev) => [data, ...prev]);
      setAlbumCount((c) => c + 1);
      setSelectedAlbum(data);
      setAlbumForm({ ...EMPTY_ALBUM_FORM, album_date: new Date().toISOString().slice(0, 10) });
      setAlbumFeedback({ type: 'success', text: t('cms.album_created') });
    } catch (err) {
      setAlbumFeedback({ type: 'error', text: err.message || t('cms.save_error') });
    } finally {
      setAlbumSaving(false);
    }
  };

  const handleDeleteAlbum = async (albumId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/gallery/${albumId}?type=album`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Delete album failed');
      const remaining = albums.filter((a) => String(a.id) !== String(albumId));
      setAlbums(remaining);
      setAlbumCount(remaining.length);
      if (String(selectedAlbum?.id) === String(albumId)) {
        setSelectedAlbum(remaining[0] || null);
        setAlbumPhotos([]);
      }
    } catch (err) {
      setAlbumFeedback({ type: 'error', text: err.message });
    }
  };

  const handleBatchPhotoUpload = async (files) => {
    const fileList = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (fileList.length === 0) return;
    setUploadingPhotos(true);
    setAlbumFeedback(null);

    try {
      for (const file of fileList) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const res = await fetch(`${BASE_URL}/api/gallery`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            image: dataUrl,
            filename: file.name,
            album_id: selectedAlbum?.id || undefined,
          }),
        });
        const uploaded = await res.json();
        if (!res.ok) throw new Error(uploaded.message || uploaded.error || 'Upload failed');

        setAlbumPhotos((prev) => [uploaded, ...prev]);
        if (selectedAlbum) {
          setAlbums((prev) =>
            prev.map((a) =>
              String(a.id) === String(selectedAlbum.id)
                ? {
                    ...a,
                    photo_count: (a.photo_count || 0) + 1,
                    cover_url: a.cover_url || uploaded.url,
                  }
                : a
            )
          );
        }
      }
      setAlbumFeedback({ type: 'success', text: t('cms.photos_uploaded') });
    } catch (err) {
      setAlbumFeedback({ type: 'error', text: err.message });
    } finally {
      setUploadingPhotos(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleDeletePhoto = async (photoName) => {
    try {
      const res = await fetch(`${BASE_URL}/api/gallery/${encodeURIComponent(photoName)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      setAlbumPhotos((prev) => prev.filter((p) => p.name !== photoName));
    } catch (err) {
      setAlbumFeedback({ type: 'error', text: err.message });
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

      {/* 1. Teaching & Sermons Tab */}
      {activeTab === 'teachings' && (
        <div className="studio-cms-grid">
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

            <div className="studio-cms-field">
              <label htmlFor="cms-series">{t('cms.field_series')}</label>
              <input
                id="cms-series"
                type="text"
                value={form.series_name}
                onChange={(e) => setForm((f) => ({ ...f, series_name: e.target.value }))}
                placeholder={t('cms.field_series_placeholder')}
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
              <div className="studio-cms-upload-row">
                <label className="studio-cms-upload-btn">
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleStudyPdfUpload}
                    disabled={uploadingPdf}
                    style={{ display: 'none' }}
                    aria-label={t('cms.upload_study_pdf')}
                  />
                  <span>{uploadingPdf ? t('cms.uploading_pdf') : t('cms.upload_study_pdf')}</span>
                </label>
                {form.pdf_label && (
                  <span style={{ fontSize: '12px', color: '#475569' }}>{form.pdf_label}</span>
                )}
              </div>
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
                onClick={() => handleSaveTeaching('draft')}
              >
                {t('cms.save_draft')}
              </button>
              <button
                type="button"
                className="ps-rsvp-btn"
                disabled={saving || !form.title.trim()}
                onClick={() => handleSaveTeaching('published')}
              >
                {t('cms.publish_cta')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. News & Notices Tab */}
      {activeTab === 'news' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="studio-cms-grid">
            <div className="studio-cms-list-card">
              <h2 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700 }}>
                {t('cms.tab_news')} ({newsList.length})
              </h2>
              {newsList.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
                  {t('news.empty')}
                </p>
              ) : (
                newsList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`studio-cms-item ${String(newsForm.id) === String(item.id) ? 'selected' : ''}`}
                    onClick={() => handleSelectNews(item)}
                  >
                    <div className="studio-cms-item-top">
                      <strong style={{ fontSize: '14px' }}>{item.title}</strong>
                      <span className={`studio-status-pill ${item.status === 'draft' ? 'draft' : 'published'}`}>
                        {item.status === 'draft' ? t('cms.status_draft') : t('cms.status_published')}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--ps-text-muted)' }}>
                      {item.date_from ? String(item.date_from).slice(0, 10) : ''}
                      {item.date_to ? ` – ${String(item.date_to).slice(0, 10)}` : ''}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="studio-cms-editor-card">
              <h2 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 700 }}>
                {newsForm.id ? t('cms.news_edit_title') : t('cms.news_create_title')}
              </h2>

              <div className="studio-cms-field">
                <label htmlFor="cms-news-title">{t('cms.news_field_title')}</label>
                <input
                  id="cms-news-title"
                  type="text"
                  value={newsForm.title}
                  onChange={(e) => setNewsForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="December Food Bank Drive"
                />
              </div>

              <div className="studio-cms-row-2">
                <div className="studio-cms-field">
                  <label htmlFor="cms-news-from">{t('cms.news_date_from')}</label>
                  <input
                    id="cms-news-from"
                    type="date"
                    value={newsForm.date_from}
                    onChange={(e) => setNewsForm((f) => ({ ...f, date_from: e.target.value }))}
                  />
                </div>
                <div className="studio-cms-field">
                  <label htmlFor="cms-news-to">{t('cms.news_date_to')}</label>
                  <input
                    id="cms-news-to"
                    type="date"
                    value={newsForm.date_to}
                    onChange={(e) => setNewsForm((f) => ({ ...f, date_to: e.target.value }))}
                  />
                </div>
              </div>

              <div className="studio-cms-field">
                <label htmlFor="cms-news-desc">{t('cms.news_field_desc')}</label>
                <textarea
                  id="cms-news-desc"
                  rows={4}
                  value={newsForm.description}
                  onChange={(e) => setNewsForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Announcement details..."
                />
              </div>

              {newsFeedback && (
                <div className={`studio-scanner-banner ${newsFeedback.type}`} role="status">
                  {newsFeedback.text}
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '10px 0', fontSize: '13px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={notifySubscribers}
                  onChange={(e) => setNotifySubscribers(e.target.checked)}
                />
                <span>{t('cms.notify_push_label')}</span>
              </label>

              <div className="studio-cms-actions">
                {newsForm.id && (
                  <button
                    type="button"
                    className="studio-btn-danger"
                    onClick={() => handleDeleteNews(newsForm.id)}
                  >
                    {t('gallery.delete')}
                  </button>
                )}
                <button
                  type="button"
                  className="studio-btn-secondary"
                  disabled={newsSaving || !newsForm.title.trim()}
                  onClick={() => handleSaveNews('draft')}
                >
                  {t('cms.save_draft')}
                </button>
                <button
                  type="button"
                  className="ps-rsvp-btn"
                  disabled={newsSaving || !newsForm.title.trim()}
                  onClick={() => handleSaveNews('published')}
                >
                  {t('cms.publish_cta')}
                </button>
              </div>
            </div>
          </div>

          <div className="studio-card">
            <WelcomeManager token={token} BASE_URL={BASE_URL} />
          </div>
        </div>
      )}

      {/* 3. Google Drive Albums Tab */}
      {activeTab === 'albums' && (
        <div className="studio-cms-grid">
          <div className="studio-cms-list-card">
            <h2 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700 }}>
              {t('cms.tab_albums')} ({albums.length})
            </h2>
            {albums.length === 0 ? (
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
                {t('cms.empty_albums')}
              </p>
            ) : (
              albums.map((album) => (
                <div
                  key={album.id}
                  className={`studio-cms-item ${String(selectedAlbum?.id) === String(album.id) ? 'selected' : ''}`}
                  onClick={() => setSelectedAlbum(album)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setSelectedAlbum(album);
                  }}
                >
                  <div className="studio-cms-item-top">
                    <strong style={{ fontSize: '14px' }}>{album.title}</strong>
                    <span className="studio-status-pill published">{album.category || 'Sunday'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--ps-text-muted)' }}>
                    <span>
                      {album.photo_count ?? 0} {t('gallery.photos_unit')} • {album.album_date || ''}
                    </span>
                    <button
                      type="button"
                      className="studio-planner-remove-btn"
                      aria-label={`Delete ${album.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteAlbum(album.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="studio-cms-editor-card">
            <h2 style={{ margin: '0 0 14px 0', fontSize: '16px', fontWeight: 700 }}>
              {t('cms.create_album_title')}
            </h2>

            <form onSubmit={handleCreateAlbum}>
              <div className="studio-cms-field">
                <label htmlFor="cms-album-title">{t('cms.album_field_title')}</label>
                <input
                  id="cms-album-title"
                  type="text"
                  value={albumForm.title}
                  onChange={(e) => setAlbumForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Christmas Outreach"
                  required
                />
              </div>

              <div className="studio-cms-row-2">
                <div className="studio-cms-field">
                  <label htmlFor="cms-album-category">{t('cms.album_field_category')}</label>
                  <select
                    id="cms-album-category"
                    value={albumForm.category}
                    onChange={(e) => setAlbumForm((f) => ({ ...f, category: e.target.value }))}
                  >
                    <option value="Sunday">{t('gallery.cat_sunday')}</option>
                    <option value="Youth">{t('gallery.cat_youth')}</option>
                    <option value="Outreach">{t('gallery.cat_outreach')}</option>
                  </select>
                </div>
                <div className="studio-cms-field">
                  <label htmlFor="cms-album-date">{t('cms.album_field_date')}</label>
                  <input
                    id="cms-album-date"
                    type="date"
                    value={albumForm.album_date}
                    onChange={(e) => setAlbumForm((f) => ({ ...f, album_date: e.target.value }))}
                  />
                </div>
              </div>

              <div className="studio-cms-field">
                <label htmlFor="cms-album-folder">{t('cms.album_field_folder')}</label>
                <input
                  id="cms-album-folder"
                  type="text"
                  value={albumForm.drive_folder_id}
                  onChange={(e) => setAlbumForm((f) => ({ ...f, drive_folder_id: e.target.value }))}
                  placeholder={t('cms.album_folder_placeholder')}
                />
              </div>

              {albumFeedback && (
                <div className={`studio-scanner-banner ${albumFeedback.type}`} role="status">
                  {albumFeedback.text}
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '10px 0', fontSize: '13px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={notifySubscribers}
                  onChange={(e) => setNotifySubscribers(e.target.checked)}
                />
                <span>{t('cms.notify_push_label')}</span>
              </label>

              <div className="studio-cms-actions">
                <button
                  type="submit"
                  className="ps-rsvp-btn"
                  disabled={albumSaving || !albumForm.title.trim()}
                >
                  {albumSaving ? t('planner.saving') : t('cms.create_album_cta')}
                </button>
              </div>
            </form>

            <hr style={{ margin: '20px 0', border: 'none', borderTop: '1px solid var(--ps-border)' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
                {selectedAlbum
                  ? `${selectedAlbum.title} — ${t('cms.album_photos_title')}`
                  : t('cms.album_photos_title')}
              </h3>
              <button
                type="button"
                className="studio-btn-secondary"
                disabled={uploadingPhotos}
                onClick={() => photoInputRef.current?.click()}
              >
                {uploadingPhotos ? t('gallery.uploading') : `+ ${t('cms.upload_photos_cta')}`}
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => handleBatchPhotoUpload(e.target.files)}
              />
            </div>

            {albumPhotos.length === 0 ? (
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
                {t('gallery.empty_photos')}
              </p>
            ) : (
              <div className="studio-cms-photo-grid">
                {albumPhotos.map((img, idx) => {
                  const src = img.url.startsWith('http') ? img.url : `${BASE_URL}${img.url}`;
                  return (
                    <div key={img.name || idx} className="studio-cms-photo-item">
                      <img src={src} alt={img.name} loading="lazy" />
                      <button
                        type="button"
                        aria-label={`Delete ${img.name}`}
                        className="studio-cms-photo-del"
                        onClick={() => handleDeletePhoto(img.name)}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default StudioCmsManager;
