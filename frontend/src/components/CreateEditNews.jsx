import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function FileIcon({ type }) {
  if (!type) return <span>📎</span>;
  if (type.startsWith('image/')) return <span>🖼️</span>;
  if (type === 'application/pdf') return <span>📄</span>;
  if (type.includes('word') || type.includes('document')) return <span>📝</span>;
  if (type.includes('presentation') || type.includes('powerpoint')) return <span>📊</span>;
  if (type.includes('sheet') || type.includes('excel')) return <span>📋</span>;
  return <span>📎</span>;
}

const MAX_DOCS = 5;

function CreateEditNews({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    image_url: '',
    date_from: '',
    date_to: '',
  });
  const [hasEndDate, setHasEndDate] = useState(false);
  const [imageType, setImageType] = useState('url');
  const [imageUploading, setImageUploading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const docInputRef = useRef();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const [notifySubscribers, setNotifySubscribers] = useState(!isEdit);

  useEffect(() => {
    if (isEdit) {
      setLoading(true);
      fetch(`${BASE_URL}/api/news/${id}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            setFormData({
              title: data.title || '',
              description: data.description || '',
              image_url: data.image_url || '',
              date_from: data.date_from ? data.date_from.slice(0, 16) : '',
              date_to: data.date_to ? data.date_to.slice(0, 16) : '',
            });
            if (data.date_to) setHasEndDate(true);
            if (Array.isArray(data.documents) && data.documents.length > 0) {
              setDocuments(
                data.documents.map((d, idx) => ({
                  localId: `existing-${idx}`,
                  driveId: d.driveId || null,
                  name: d.name || 'File',
                  url: d.url,
                  type: d.type || '',
                  status: 'done',
                }))
              );
            }
          }
        })
        .catch((err) => console.error('Error fetching news:', err))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit, BASE_URL]);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageUploading(true);
    setStatusBanner(null);
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            file: reader.result,
            filename: file.name,
            folder: 'news',
            newsTitle: formData.title || 'Untitled',
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setFormData((prev) => ({ ...prev, image_url: data.url }));
          setStatusBanner({ type: 'success', text: 'Cover image uploaded.' });
        } else {
          setStatusBanner({ type: 'error', text: t('news.form.image_upload_failed') });
        }
      } catch (err) {
        console.error(err);
        setStatusBanner({ type: 'error', text: t('news.form.image_upload_failed') });
      } finally {
        setImageUploading(false);
      }
    };
  };

  const handleDocFilesSelect = async (files) => {
    if (documents.length >= MAX_DOCS) return;
    const slots = MAX_DOCS - documents.length;
    const filesToAdd = Array.from(files).slice(0, slots);
    if (filesToAdd.length === 0) return;

    const newEntries = filesToAdd.map((file) => ({
      localId: Math.random().toString(36).substr(2, 9),
      driveId: null,
      name: file.name,
      url: null,
      type: file.type,
      status: 'uploading',
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));

    setDocuments((prev) => [...prev, ...newEntries]);

    const newsTitle = formData.title.trim() || 'Untitled';
    const results = await Promise.allSettled(
      newEntries.map(async (entry) => {
        const reader = new FileReader();
        const base64 = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(entry.file);
        });
        const res = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            file: base64,
            filename: entry.name,
            folder: 'news',
            newsTitle,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        return { localId: entry.localId, data };
      })
    );

    setDocuments((prev) => {
      const updated = [...prev];
      results.forEach((result, idx) => {
        const localId = newEntries[idx].localId;
        const docIdx = updated.findIndex((d) => d.localId === localId);
        if (docIdx === -1) return;
        if (result.status === 'fulfilled') {
          const { data } = result.value;
          updated[docIdx] = {
            ...updated[docIdx],
            driveId: data.driveId,
            url: data.url,
            type: data.contentType || updated[docIdx].type,
            status: 'done',
            file: null,
          };
        } else {
          updated[docIdx] = {
            ...updated[docIdx],
            status: 'error',
            error: result.reason?.message || 'Upload failed',
          };
        }
      });
      return updated;
    });
  };

  const uploadPendingDocs = async (docs, title) => {
    const updated = [...docs];
    for (let i = 0; i < updated.length; i++) {
      if (updated[i].status !== 'pending') continue;
      updated[i] = { ...updated[i], status: 'uploading' };
      setDocuments([...updated]);
      try {
        const reader = new FileReader();
        const base64 = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(updated[i].file);
        });
        const res = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ file: base64, filename: updated[i].name, folder: 'news', newsTitle: title }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        updated[i] = {
          ...updated[i],
          driveId: data.driveId,
          url: data.url,
          type: data.contentType || updated[i].type,
          status: 'done',
          file: null,
        };
      } catch (err) {
        updated[i] = { ...updated[i], status: 'error', error: err.message };
      }
      setDocuments([...updated]);
    }
    return updated;
  };

  const removeDoc = async (localId) => {
    const doc = documents.find((d) => d.localId === localId);
    if (!doc) return;
    if (doc.driveId) {
      try {
        await fetch(`${BASE_URL}/api/gallery/${encodeURIComponent(doc.driveId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.error('Drive delete error:', err);
      }
    }
    setDocuments((prev) => prev.filter((d) => d.localId !== localId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    if (!formData.title.trim()) {
      setStatusBanner({ type: 'error', text: t('news.form.title_required') });
      return;
    }
    if (!formData.date_from) {
      setStatusBanner({ type: 'error', text: t('news.form.date_from_required') });
      return;
    }
    setSubmitting(true);
    try {
      const finalDocs = await uploadPendingDocs(documents, formData.title);
      if (finalDocs.some((d) => d.status === 'error')) {
        setStatusBanner({ type: 'error', text: t('news.form.upload_error') });
        setSubmitting(false);
        return;
      }
      const docsSaved = finalDocs
        .filter((d) => d.status === 'done')
        .map((d) => ({ driveId: d.driveId, name: d.name, url: d.url, type: d.type }));

      const endpoint = isEdit ? `${BASE_URL}/api/news/${id}` : `${BASE_URL}/api/news`;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...formData,
          date_from: new Date(formData.date_from).toISOString(),
          date_to: hasEndDate && formData.date_to ? new Date(formData.date_to).toISOString() : null,
          documents: docsSaved,
          notify_subscribers: notifySubscribers,
        }),
      });

      if (res.ok) {
        navigate('/news');
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusBanner({ type: 'error', text: err.message || t('news.form.save_failed') });
      }
    } catch (err) {
      console.error('Error saving news:', err);
      setStatusBanner({ type: 'error', text: t('news.form.save_failed') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div style={{ padding: '2rem' }}>{t('news.loading')}</div>;

  const uploadingCount = documents.filter((d) => d.status === 'uploading').length;
  const isDocUploading = uploadingCount > 0;

  return (
    <form onSubmit={handleSubmit} className="ps-studio-editor" noValidate>
      <div className="ps-studio-editor-header">
        <div>
          <h2 className="ps-studio-editor-title">
            {isEdit ? t('news.edit_title') : t('news.create_title')}
          </h2>
          <p className="ps-studio-editor-sub">
            Power Station Studio • Google Drive attachments & Web Push toggle
          </p>
        </div>
        <div className="ps-studio-header-actions">
          <button
            type="button"
            className="ps-studio-pill-secondary"
            onClick={() => navigate('/news')}
          >
            {t('news.form.cancel')}
          </button>
          <button
            type="submit"
            className="ps-studio-pill-primary"
            disabled={submitting || imageUploading || isDocUploading}
          >
            {isDocUploading
              ? `${t('news.form.uploading')} ${uploadingCount}...`
              : submitting
              ? t('news.form.saving')
              : isEdit
              ? t('news.form.update')
              : t('news.form.create')}
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status" data-testid="news-form-banner">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}

      <div className="ps-studio-form-grid">
        {/* Left Card */}
        <section className="ps-studio-card">
          <h3 className="ps-studio-card-title">{t('news.form.title_placeholder')}</h3>

          <div className="ps-studio-field">
            <label htmlFor="news-form-title">{t('news.form.title_placeholder')}</label>
            <input
              id="news-form-title"
              type="text"
              placeholder={t('news.form.title_placeholder')}
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div className="ps-studio-row-2">
            <div className="ps-studio-field">
              <label htmlFor="news-form-from">{t('news.form.date_from')}</label>
              <input
                id="news-form-from"
                type="datetime-local"
                value={formData.date_from}
                onChange={(e) => setFormData({ ...formData, date_from: e.target.value })}
                required
              />
            </div>
            <div className="ps-studio-field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '10px 0' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={hasEndDate}
                  onChange={(e) => {
                    setHasEndDate(e.target.checked);
                    if (!e.target.checked) setFormData((prev) => ({ ...prev, date_to: '' }));
                  }}
                />
                <span>{t('news.form.has_end_date')}</span>
              </label>
            </div>
          </div>

          {hasEndDate && (
            <div className="ps-studio-field">
              <label htmlFor="news-form-to">{t('news.form.date_to')}</label>
              <input
                id="news-form-to"
                type="datetime-local"
                value={formData.date_to}
                onChange={(e) => setFormData({ ...formData, date_to: e.target.value })}
              />
            </div>
          )}

          <div className="ps-studio-field">
            <label htmlFor="news-form-desc">{t('news.form.description_placeholder')}</label>
            <textarea
              id="news-form-desc"
              placeholder={t('news.form.description_placeholder')}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={6}
            />
          </div>
        </section>

        {/* Right Side Column */}
        <div className="ps-studio-side-col">
          <section className="ps-studio-card">
            <h3 className="ps-studio-card-title">{t('studio_form.media_card')}</h3>
            <div className="ps-studio-mode-tabs">
              <button
                type="button"
                className={`ps-studio-mode-tab ${imageType === 'url' ? 'active' : ''}`}
                onClick={() => setImageType('url')}
              >
                {t('news.form.image_url')}
              </button>
              <button
                type="button"
                className={`ps-studio-mode-tab ${imageType === 'upload' ? 'active' : ''}`}
                onClick={() => setImageType('upload')}
              >
                {t('news.form.upload_image')}
              </button>
            </div>

            {imageType === 'url' ? (
              <div className="ps-studio-field">
                <input
                  type="text"
                  placeholder={t('news.form.image_url_placeholder')}
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                />
              </div>
            ) : (
              <div className="ps-studio-dropzone">
                <span className="ps-studio-dropzone-pill">GOOGLE DRIVE PROXY (/News)</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} disabled={imageUploading} />
                {imageUploading && <span style={{ fontSize: '12px', color: '#71717a' }}>{t('news.form.uploading')}</span>}
              </div>
            )}

            <div className="ps-studio-dropzone">
              <span className="ps-studio-dropzone-pill">{t('news.attachments')} ({documents.length}/{MAX_DOCS})</span>
              <input
                ref={docInputRef}
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleDocFilesSelect(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="ps-btn-outline"
                disabled={documents.length >= MAX_DOCS}
                onClick={() => docInputRef.current?.click()}
                style={{ fontSize: '12px' }}
              >
                + {t('news.form.add_files')}
              </button>
            </div>

            {documents.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {documents.map((doc) => (
                  <div
                    key={doc.localId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      background: '#f8f9fa',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <FileIcon type={doc.type} />
                      <span style={{ fontSize: '12px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {doc.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDoc(doc.localId)}
                      disabled={doc.status === 'uploading'}
                      style={{ background: 'none', border: 'none', color: '#ff4757', cursor: 'pointer', fontSize: '14px' }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ps-studio-card">
            <h3 className="ps-studio-card-title">{t('studio_form.push_card')}</h3>
            <label className="ps-studio-push-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  aria-label={t('cms.notify_push_label')}
                  checked={notifySubscribers}
                  onChange={(e) => setNotifySubscribers(e.target.checked)}
                />
                <span>{t('cms.notify_push_label')}</span>
              </span>
              <span className={`ps-studio-push-pill ${notifySubscribers ? '' : 'off'}`} aria-hidden="true">
                {notifySubscribers ? 'ON' : 'OFF'}
              </span>
            </label>
            <p style={{ margin: 0, fontSize: '11.5px', color: '#71717a', lineHeight: 1.45 }}>
              {t('studio_form.push_hint')}
            </p>
          </section>
        </div>
      </div>
    </form>
  );
}

export default CreateEditNews;
