import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function EditEvent({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    title: '',
    date: '',
    end_date: '',
    description: '',
    location: '',
    max_capacity: '',
    image_url: '',
  });
  const [imageType, setImageType] = useState('url');
  const [uploading, setUploading] = useState(false);
  const [hasEndDate, setHasEndDate] = useState(false);
  const [storageImages, setStorageImages] = useState([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();
  const { id } = useParams();

  const formatDateForInput = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  };

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/events/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setFormData({
            title: data.title,
            date: formatDateForInput(data.date),
            end_date: formatDateForInput(data.end_date),
            description: data.description || '',
            location: data.location || '',
            max_capacity: data.max_capacity != null ? String(data.max_capacity) : '',
            image_url: data.image_url || '',
          });
          setHasEndDate(!!data.end_date);
          if (data.image_url && data.image_url.includes('supabase')) {
            setImageType('storage');
          }
        } else {
          setStatusBanner({ type: 'error', text: 'Failed to fetch event details' });
          navigate('/events');
        }
      } catch (error) {
        console.error('Error fetching event:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id, token, BASE_URL, navigate]);

  useEffect(() => {
    if (imageType === 'storage') {
      const fetchStorageImages = async () => {
        setLoadingImages(true);
        try {
          const response = await fetch(`${BASE_URL}/api/upload`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (response.ok) {
            const data = await response.json();
            setStorageImages(Array.isArray(data) ? data : []);
          }
        } catch (error) {
          console.error('Error fetching images:', error);
        } finally {
          setLoadingImages(false);
        }
      };
      fetchStorageImages();
    }
  }, [imageType, token, BASE_URL]);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setStatusBanner(null);
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            image: reader.result,
            filename: file.name,
            folder: 'events',
          }),
        });

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error('Server returned invalid response');
        }

        if (response.ok) {
          setFormData((prev) => ({ ...prev, image_url: data.url }));
          setStatusBanner({ type: 'success', text: 'Cover image uploaded.' });
        } else {
          setStatusBanner({ type: 'error', text: data.error || 'Upload failed' });
        }
      } catch (error) {
        console.error(error);
        setStatusBanner({ type: 'error', text: `Upload error: ${error.message}` });
      } finally {
        setUploading(false);
      }
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    try {
      const payload = {
        ...formData,
        date: new Date(formData.date).toISOString(),
        end_date: formData.end_date ? new Date(formData.end_date).toISOString() : null,
        max_capacity: formData.max_capacity ? parseInt(formData.max_capacity, 10) : null,
      };

      const response = await fetch(`${BASE_URL}/api/events/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        navigate(-1);
      } else {
        const data = await response.json().catch(() => ({}));
        setStatusBanner({ type: 'error', text: data.message || 'Failed to update event' });
      }
    } catch (error) {
      console.error('Error updating event:', error);
      setStatusBanner({ type: 'error', text: 'Failed to update event' });
    }
  };

  if (loading) return <div style={{ padding: '24px' }}>Loading...</div>;

  return (
    <form onSubmit={handleSubmit} className="ps-studio-editor">
      <div className="ps-studio-editor-header">
        <div>
          <h2 className="ps-studio-editor-title">Edit Event</h2>
          <p className="ps-studio-editor-sub">Power Station Studio • Update event details & capacity</p>
        </div>
        <div className="ps-studio-header-actions">
          <button type="button" className="ps-studio-pill-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="ps-studio-pill-primary" disabled={uploading}>
            Update Event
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
          <h3 className="ps-studio-card-title">Event Details</h3>

          <div className="ps-studio-field">
            <label htmlFor="edit-event-title">Event Title</label>
            <input
              id="edit-event-title"
              type="text"
              placeholder="Event Title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div className="ps-studio-row-2">
            <div className="ps-studio-field">
              <label htmlFor="edit-event-date">Date & Time</label>
              <input
                id="edit-event-date"
                type="datetime-local"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
              />
            </div>
            <div className="ps-studio-field">
              <label htmlFor="edit-event-location">Venue / Location</label>
              <input
                id="edit-event-location"
                type="text"
                placeholder="Location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>
          </div>

          <div className="ps-studio-row-2">
            <div className="ps-studio-field">
              <label htmlFor="edit-event-capacity">{t('events.max_capacity_label')}</label>
              <input
                id="edit-event-capacity"
                type="number"
                min="1"
                placeholder="Max Capacity (Optional)"
                aria-label="Max Capacity"
                value={formData.max_capacity}
                onChange={(e) => setFormData({ ...formData, max_capacity: e.target.value })}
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
                    if (!e.target.checked) setFormData((prev) => ({ ...prev, end_date: '' }));
                  }}
                />
                <span>End Date?</span>
              </label>
            </div>
          </div>

          {hasEndDate && (
            <div className="ps-studio-field">
              <label htmlFor="edit-event-end-date">End Date & Time</label>
              <input
                id="edit-event-end-date"
                type="datetime-local"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                required={hasEndDate}
              />
            </div>
          )}

          <div className="ps-studio-field">
            <label htmlFor="edit-event-desc">Description</label>
            <textarea
              id="edit-event-desc"
              placeholder="Description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
        </section>

        <div className="ps-studio-side-col">
          <section className="ps-studio-card">
            <h3 className="ps-studio-card-title">{t('studio_form.media_card')}</h3>
            <div className="ps-studio-mode-tabs">
              {['url', 'upload', 'storage'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`ps-studio-mode-tab ${imageType === mode ? 'active' : ''}`}
                  onClick={() => setImageType(mode)}
                >
                  {mode === 'url' ? 'Image URL' : mode === 'upload' ? 'Upload' : 'Storage'}
                </button>
              ))}
            </div>

            {imageType === 'url' && (
              <div className="ps-studio-field">
                <input
                  type="text"
                  placeholder="Image URL (Optional)"
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                />
              </div>
            )}

            {imageType === 'upload' && (
              <div className="ps-studio-dropzone">
                <span className="ps-studio-dropzone-pill">GOOGLE DRIVE PROXY (/Events)</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} disabled={uploading} />
                {uploading && <span style={{ fontSize: '12px', color: '#71717a' }}>Uploading...</span>}
              </div>
            )}

            {imageType === 'storage' && (
              <div>
                {loadingImages ? (
                  <p style={{ fontSize: '12px', color: '#71717a' }}>Loading images...</p>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                    {storageImages.length === 0 && (
                      <p style={{ fontSize: '12px', color: '#71717a' }}>No images found in storage.</p>
                    )}
                    {storageImages.map((img) => (
                      <img
                        key={img.name}
                        src={img.url}
                        alt={img.name}
                        title={img.name}
                        style={{
                          width: '68px',
                          height: '68px',
                          objectFit: 'cover',
                          cursor: 'pointer',
                          border:
                            formData.image_url === img.url
                              ? '3px solid var(--ps-orange, #FE5708)'
                              : '1px solid #e4e4e7',
                          borderRadius: '8px',
                        }}
                        onClick={() => setFormData({ ...formData, image_url: img.url })}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </form>
  );
}

export default EditEvent;
