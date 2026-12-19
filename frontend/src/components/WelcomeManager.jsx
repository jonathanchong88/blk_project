import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const emptyForm = () => ({
  order_index: 0,
  image_url: '',
  en_subtitle: '',
  en_title: '',
  en_text: '',
  en_author: '',
  zh_subtitle: '',
  zh_title: '',
  zh_text: '',
  zh_author: '',
  is_active: true,
});

function LangFields({ form, lang, onChange }) {
  const isZh = lang === 'zh';
  const prefix = lang;
  const ph = isZh
    ? {
        subtitle: '例：主任牧师的话',
        title: '例：欢迎来到 Power Station 活力站',
        text: '例：欢迎您加入我们的主日崇拜与小组生活...',
        author: '例：-- 牧师团队',
      }
    : {
        subtitle: 'e.g. A Word From Our Senior Pastor',
        title: 'e.g. Welcome Home to Power Station',
        text: 'e.g. Join us Sundays at 10:00 AM at LCMS Balakong...',
        author: 'e.g. -- Pastoral Team',
      };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="ps-studio-field">
        <label>Subtitle (optional)</label>
        <input
          type="text"
          placeholder={ph.subtitle}
          value={form[`${prefix}_subtitle`]}
          onChange={(e) => onChange(`${prefix}_subtitle`, e.target.value)}
        />
      </div>
      <div className="ps-studio-field">
        <label>Title {!isZh && '*'}</label>
        <input
          type="text"
          placeholder={ph.title}
          value={form[`${prefix}_title`]}
          onChange={(e) => onChange(`${prefix}_title`, e.target.value)}
          required={!isZh}
        />
      </div>
      <div className="ps-studio-field">
        <label>Welcome Text {!isZh && '*'}</label>
        <textarea
          placeholder={ph.text}
          value={form[`${prefix}_text`]}
          onChange={(e) => onChange(`${prefix}_text`, e.target.value)}
          required={!isZh}
        />
      </div>
      <div className="ps-studio-field">
        <label>Author (optional)</label>
        <input
          type="text"
          placeholder={ph.author}
          value={form[`${prefix}_author`]}
          onChange={(e) => onChange(`${prefix}_author`, e.target.value)}
        />
      </div>
    </div>
  );
}

function WelcomeManager({ token, BASE_URL }) {
  const { t, i18n } = useTranslation();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [activeTab, setActiveTab] = useState('en');
  const [imageUploading, setImageUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/welcome-entries?all=1`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setEntries(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching welcome entries:', err);
    } finally {
      setLoading(false);
    }
  }, [BASE_URL, token]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm(), order_index: entries.length });
    setActiveTab('en');
    setShowForm(true);
    setStatusBanner(null);
  };

  const openEdit = (entry) => {
    setEditingId(entry.id);
    setForm({
      order_index: entry.order_index ?? 0,
      image_url: entry.image_url || '',
      en_subtitle: entry.en_subtitle || '',
      en_title: entry.en_title || '',
      en_text: entry.en_text || '',
      en_author: entry.en_author || '',
      zh_subtitle: entry.zh_subtitle || '',
      zh_title: entry.zh_title || '',
      zh_text: entry.zh_text || '',
      zh_author: entry.zh_author || '',
      is_active: entry.is_active !== false,
    });
    setActiveTab('en');
    setShowForm(true);
    setStatusBanner(null);
  };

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
          body: JSON.stringify({ file: reader.result, filename: file.name, folder: 'home' }),
        });
        const data = await res.json();
        if (res.ok) {
          setForm((prev) => ({ ...prev, image_url: data.url }));
          setStatusBanner({ type: 'success', text: 'Image uploaded.' });
        } else {
          setStatusBanner({ type: 'error', text: data.error || 'Image upload failed' });
        }
      } catch (err) {
        console.error(err);
        setStatusBanner({ type: 'error', text: 'Image upload failed' });
      } finally {
        setImageUploading(false);
      }
    };
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    if (!form.en_title.trim() || !form.en_text.trim()) {
      setStatusBanner({ type: 'error', text: 'English title and welcome text are required.' });
      return;
    }
    setSubmitting(true);
    try {
      const url = editingId
        ? `${BASE_URL}/api/welcome-entries/${editingId}`
        : `${BASE_URL}/api/welcome-entries`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        setShowForm(false);
        setEditingId(null);
        setStatusBanner({ type: 'success', text: 'Welcome block saved.' });
        await fetchEntries();
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusBanner({ type: 'error', text: err.error || err.message || 'Failed to save entry' });
      }
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', text: 'Failed to save entry' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this welcome entry?')) return;
    try {
      const res = await fetch(`${BASE_URL}/api/welcome-entries/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setEntries((prev) => prev.filter((item) => item.id !== id));
        setStatusBanner({ type: 'success', text: 'Welcome entry deleted.' });
      } else {
        setStatusBanner({ type: 'error', text: 'Failed to delete entry' });
      }
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', text: 'Failed to delete entry' });
    }
  };

  const handleToggleActive = async (entry) => {
    try {
      const res = await fetch(`${BASE_URL}/api/welcome-entries/${entry.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...entry, is_active: !entry.is_active }),
      });
      if (res.ok) {
        setEntries((prev) =>
          prev.map((item) => (item.id === entry.id ? { ...item, is_active: !entry.is_active } : item))
        );
      } else {
        setStatusBanner({ type: 'error', text: 'Failed to update status' });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const previewEntry = entries.find((e) => e.is_active !== false) || entries[0] || null;

  return (
    <div className="ps-studio-editor">
      <div className="ps-studio-editor-header">
        <div>
          <h2 className="ps-studio-editor-title">{t('studio_form.welcome_title')}</h2>
          <p className="ps-studio-editor-sub">
            {t('studio_form.welcome_sub')}
          </p>
        </div>
        <div className="ps-studio-header-actions">
          <button
            type="button"
            className="ps-studio-pill-secondary"
            onClick={() => i18n.changeLanguage(i18n.language === 'zh' ? 'en' : 'zh')}
          >
            EN / 简体中文
          </button>
          <button type="button" className="ps-studio-pill-primary" onClick={openAdd}>
            + Add Welcome Block
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}

      {/* Studio 10 Top Grid: Live Preview + Ordered Entries */}
      <div className="ps-welcome-studio-grid">
        <section className="ps-welcome-preview-card" data-testid="welcome-live-preview">
          <span className="ps-welcome-preview-eyebrow">{t('studio_form.live_preview')}</span>
          <h3 className="ps-welcome-preview-title">
            {previewEntry?.en_title || 'Welcome Home to Power Station 活力站'}
          </h3>
          <p className="ps-welcome-preview-sub">
            {previewEntry?.en_text ||
              'Sundays at 10:00 AM • LCMS Balakong • Bilingual Worship & Teaching'}
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
            <span className="ps-studio-pill-primary" style={{ padding: '7px 14px', fontSize: '12px', cursor: 'default' }}>
              Plan Your Visit →
            </span>
            <span
              style={{
                background: '#27272a',
                color: '#ffffff',
                borderRadius: '999px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              Watch Latest Sermon
            </span>
          </div>
        </section>

        <section className="ps-studio-card">
          <h3 className="ps-studio-card-title">{t('studio_form.ordered_entries')}</h3>
          {loading ? (
            <p style={{ margin: 0, fontSize: '13px', color: '#71717a' }}>Loading...</p>
          ) : entries.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 10px', color: '#71717a', fontSize: '13px' }}>
              <p style={{ margin: '0 0 10px' }}>No welcome entries yet.</p>
              <button type="button" className="ps-studio-pill-primary" onClick={openAdd}>
                + Create First Entry
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {entries.map((entry, idx) => (
                <div key={entry.id} className="ps-welcome-entry-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span className="ps-welcome-entry-num">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#18181b' }}>
                        {entry.en_title || entry.zh_title || 'Untitled Block'}
                      </div>
                      {entry.en_subtitle && (
                        <div style={{ fontSize: '11px', color: '#71717a' }}>{entry.en_subtitle}</div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className={`ps-user-status-badge ${entry.is_active !== false ? 'active' : 'pending'}`}
                      style={{ border: 'none', cursor: 'pointer' }}
                      onClick={() => handleToggleActive(entry)}
                    >
                      {entry.is_active !== false ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      className="ps-btn-ghost"
                      style={{ fontSize: '12px' }}
                      onClick={() => openEdit(entry)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      style={{ background: 'none', border: 'none', color: '#ff4757', cursor: 'pointer', fontSize: '15px' }}
                      aria-label="Delete entry"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Welcome Form */}
      {showForm && (
        <form onSubmit={handleSave} className="ps-studio-card" style={{ marginTop: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3 className="ps-studio-card-title">
              {editingId ? 'Edit Welcome Block' : 'New Welcome Block'}
            </h3>
            <div className="ps-studio-mode-tabs">
              <button
                type="button"
                className={`ps-studio-mode-tab ${activeTab === 'en' ? 'active' : ''}`}
                onClick={() => setActiveTab('en')}
              >
                English
              </button>
              <button
                type="button"
                className={`ps-studio-mode-tab ${activeTab === 'zh' ? 'active' : ''}`}
                onClick={() => setActiveTab('zh')}
              >
                中文
              </button>
            </div>
          </div>

          <LangFields form={form} lang={activeTab} onChange={handleFieldChange} />

          <div className="ps-studio-dropzone">
            <span className="ps-studio-dropzone-pill">Cover Image (Optional)</span>
            <input type="file" accept="image/*" onChange={handleImageUpload} disabled={imageUploading} />
            {imageUploading && <span style={{ fontSize: '12px', color: '#71717a' }}>Uploading...</span>}
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="ps-studio-pill-secondary"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="ps-studio-pill-primary" disabled={submitting || imageUploading}>
              {submitting ? 'Saving...' : 'Save Block'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default WelcomeManager;
