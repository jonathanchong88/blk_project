import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const emptyLang = () => ({
  welcome_subtitle: '',
  welcome_title: '',
  welcome_text: '',
  welcome_author: '',
});

function EditWelcome({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    en: emptyLang(),
    zh: emptyLang(),
    image_url: '',
  });
  const [activeTab, setActiveTab] = useState('en');
  const [imageUploading, setImageUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/settings?key=welcome_section`);
        if (res.ok) {
          const data = await res.json();
          if (data && !data.en) {
            setFormData({
              en: {
                welcome_subtitle: data.welcome_subtitle || '',
                welcome_title: data.welcome_title || '',
                welcome_text: data.welcome_text || '',
                welcome_author: data.welcome_author || '',
              },
              zh: emptyLang(),
              image_url: data.image_url || '',
            });
          } else if (data) {
            setFormData({
              en: {
                welcome_subtitle: data.en?.welcome_subtitle || '',
                welcome_title: data.en?.welcome_title || '',
                welcome_text: data.en?.welcome_text || '',
                welcome_author: data.en?.welcome_author || '',
              },
              zh: {
                welcome_subtitle: data.zh?.welcome_subtitle || '',
                welcome_title: data.zh?.welcome_title || '',
                welcome_text: data.zh?.welcome_text || '',
                welcome_author: data.zh?.welcome_author || '',
              },
              image_url: data.image_url || '',
            });
          }
        }
      } catch (err) {
        console.error('Error fetching welcome settings:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [BASE_URL]);

  const handleLangChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [activeTab]: { ...prev[activeTab], [field]: value },
    }));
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
          setFormData((prev) => ({ ...prev, image_url: data.url }));
          setStatusBanner({ type: 'success', text: 'Welcome hero image uploaded.' });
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ key_name: 'welcome_section', value: formData }),
      });
      if (res.ok) {
        setStatusBanner({ type: 'success', text: 'Welcome section updated.' });
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusBanner({ type: 'error', text: err.error || 'Failed to update welcome section' });
      }
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', text: 'Failed to update welcome section' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div style={{ padding: '24px' }}>Loading...</div>;

  const currentLang = formData[activeTab];

  return (
    <form onSubmit={handleSubmit} className="ps-studio-editor">
      <div className="ps-studio-editor-header">
        <div>
          <h2 className="ps-studio-editor-title">Edit Welcome Section</h2>
          <p className="ps-studio-editor-sub">Power Station Studio • Bilingual home hero settings</p>
        </div>
        <div className="ps-studio-header-actions">
          <button type="button" className="ps-studio-pill-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="ps-studio-pill-primary" disabled={submitting || imageUploading}>
            {submitting ? 'Saving...' : 'Save Changes'}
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

      <div className="ps-studio-form-grid">
        <section className="ps-studio-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="ps-studio-card-title">Welcome Content</h3>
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

          <div className="ps-studio-field">
            <label>Subtitle</label>
            <input
              type="text"
              value={currentLang.welcome_subtitle}
              onChange={(e) => handleLangChange('welcome_subtitle', e.target.value)}
            />
          </div>
          <div className="ps-studio-field">
            <label>Title</label>
            <input
              type="text"
              value={currentLang.welcome_title}
              onChange={(e) => handleLangChange('welcome_title', e.target.value)}
            />
          </div>
          <div className="ps-studio-field">
            <label>Message</label>
            <textarea
              value={currentLang.welcome_text}
              onChange={(e) => handleLangChange('welcome_text', e.target.value)}
              rows={5}
            />
          </div>
          <div className="ps-studio-field">
            <label>Author</label>
            <input
              type="text"
              value={currentLang.welcome_author}
              onChange={(e) => handleLangChange('welcome_author', e.target.value)}
            />
          </div>
        </section>

        <div className="ps-studio-side-col">
          <section className="ps-welcome-preview-card">
            <span className="ps-welcome-preview-eyebrow">{t('studio_form.live_preview')}</span>
            <h3 className="ps-welcome-preview-title">
              {currentLang.welcome_title || 'Welcome Home to Power Station 活力站'}
            </h3>
            <p className="ps-welcome-preview-sub">
              {currentLang.welcome_text || 'Sundays at 10:00 AM • LCMS Balakong'}
            </p>
          </section>

          <section className="ps-studio-card">
            <h3 className="ps-studio-card-title">{t('studio_form.media_card')}</h3>
            <div className="ps-studio-dropzone">
              <span className="ps-studio-dropzone-pill">GOOGLE DRIVE PROXY (/Home)</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} disabled={imageUploading} />
              {imageUploading && <span style={{ fontSize: '12px', color: '#71717a' }}>Uploading...</span>}
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}

export default EditWelcome;
