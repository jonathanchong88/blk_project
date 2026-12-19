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

const MAX_SHEETS = 5;

function CreateEditSong({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    locale: 'en',
    lyrics: '',
    image_url: '',
    video_url: '',
    music_sheet_url: '',
  });
  const [musicSheets, setMusicSheets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const sheetInputRef = useRef();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  useEffect(() => {
    if (isEdit) {
      const fetchSong = async () => {
        setLoading(true);
        try {
          const response = await fetch(`${BASE_URL}/api/songs/${id}`);
          if (response.ok) {
            const data = await response.json();
            setFormData(data);
            if (Array.isArray(data.music_sheet_files) && data.music_sheet_files.length > 0) {
              setMusicSheets(
                data.music_sheet_files.map((f, idx) => ({
                  localId: `existing-${idx}`,
                  driveId: f.driveId || null,
                  name: f.name || 'File',
                  url: f.url,
                  type: f.type || '',
                  status: 'done',
                }))
              );
            }
          }
        } catch (error) {
          console.error('Error fetching song:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchSong();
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
        const response = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ file: reader.result, filename: file.name, folder: 'song', songTitle: formData.title }),
        });
        if (response.ok) {
          const data = await response.json();
          setFormData((prev) => ({ ...prev, image_url: data.url }));
          setStatusBanner({ type: 'success', text: 'Song cover image uploaded.' });
        } else {
          setStatusBanner({ type: 'error', text: 'Image upload failed' });
        }
      } catch (error) {
        console.error(error);
        setStatusBanner({ type: 'error', text: 'Image upload error' });
      } finally {
        setImageUploading(false);
      }
    };
  };

  const handleSheetFilesSelect = async (files) => {
    if (musicSheets.length >= MAX_SHEETS) return;
    const slots = MAX_SHEETS - musicSheets.length;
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

    setMusicSheets((prev) => [...prev, ...newEntries]);

    const songTitle = formData.title.trim() || 'Untitled';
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
          body: JSON.stringify({ file: base64, filename: entry.name, folder: 'song', songTitle }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        return { localId: entry.localId, data };
      })
    );

    setMusicSheets((prev) => {
      const updated = [...prev];
      results.forEach((result, idx) => {
        const localId = newEntries[idx].localId;
        const sheetIdx = updated.findIndex((s) => s.localId === localId);
        if (sheetIdx === -1) return;
        if (result.status === 'fulfilled') {
          const { data } = result.value;
          updated[sheetIdx] = {
            ...updated[sheetIdx],
            driveId: data.driveId,
            url: data.url,
            type: data.contentType || updated[sheetIdx].type,
            status: 'done',
            file: null,
          };
        } else {
          updated[sheetIdx] = {
            ...updated[sheetIdx],
            status: 'error',
            error: result.reason?.message || 'Upload failed',
          };
        }
      });
      return updated;
    });
  };

  const uploadPendingSheets = async (sheets, title) => {
    const updated = [...sheets];
    for (let i = 0; i < updated.length; i++) {
      if (updated[i].status !== 'pending') continue;
      updated[i] = { ...updated[i], status: 'uploading' };
      setMusicSheets([...updated]);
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
          body: JSON.stringify({ file: base64, filename: updated[i].name, folder: 'song', songTitle: title }),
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
      setMusicSheets([...updated]);
    }
    return updated;
  };

  const removeSheet = async (localId) => {
    const sheet = musicSheets.find((s) => s.localId === localId);
    if (!sheet) return;
    if (sheet.driveId) {
      try {
        await fetch(`${BASE_URL}/api/gallery/${encodeURIComponent(sheet.driveId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.error('Drive delete error:', err);
      }
    }
    setMusicSheets((prev) => prev.filter((s) => s.localId !== localId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    if (!formData.title.trim()) {
      setStatusBanner({ type: 'error', text: 'Song title is required' });
      return;
    }
    setUploading(true);
    try {
      const finalSheets = await uploadPendingSheets(musicSheets, formData.title);
      if (finalSheets.some((s) => s.status === 'error')) {
        setStatusBanner({ type: 'error', text: 'Some files failed to upload. Please remove them or retry.' });
        setUploading(false);
        return;
      }

      const music_sheet_files = finalSheets
        .filter((s) => s.status === 'done')
        .map((s) => ({ driveId: s.driveId, name: s.name, url: s.url, type: s.type }));

      const endpoint = isEdit ? `${BASE_URL}/api/songs/${id}` : `${BASE_URL}/api/songs`;
      const method = isEdit ? 'PUT' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...formData, music_sheet_files }),
      });

      if (response.ok) {
        navigate(isEdit ? `/worship/songs/${id}` : '/worship/songs');
      } else {
        const err = await response.json().catch(() => ({}));
        setStatusBanner({ type: 'error', text: err.message || 'Failed to save song' });
      }
    } catch (error) {
      console.error('Error saving song:', error);
      setStatusBanner({ type: 'error', text: 'An error occurred. Please try again.' });
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <div style={{ padding: '24px' }}>Loading...</div>;

  const uploadingCount = musicSheets.filter((s) => s.status === 'uploading').length;
  const isDocUploading = uploadingCount > 0;

  return (
    <form onSubmit={handleSubmit} className="ps-studio-editor" noValidate>
      <div className="ps-studio-editor-header">
        <div>
          <h2 className="ps-studio-editor-title">{isEdit ? 'Edit Song' : 'Create Song'}</h2>
          <p className="ps-studio-editor-sub">
            Power Station Studio • Lyrics, chord charts & Google Drive Chord PDFs
          </p>
        </div>
        <div className="ps-studio-header-actions">
          <button
            type="button"
            className="ps-studio-pill-secondary"
            onClick={() => navigate(isEdit ? `/worship/songs/${id}` : '/worship/songs')}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="ps-studio-pill-primary"
            disabled={uploading || imageUploading || isDocUploading}
          >
            {isDocUploading
              ? `Uploading ${uploadingCount}...`
              : uploading
              ? 'Saving...'
              : isEdit
              ? 'Update Song'
              : 'Create Song'}
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status" data-testid="song-form-banner">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}

      <div className="ps-studio-form-grid">
        {/* Left: Song Details & Lyrics */}
        <section className="ps-studio-card">
          <h3 className="ps-studio-card-title">Song Details</h3>

          <div className="ps-studio-field">
            <label htmlFor="song-title">Song Title</label>
            <input
              id="song-title"
              type="text"
              placeholder="Song Title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div className="ps-studio-row-2">
            <div className="ps-studio-field">
              <label htmlFor="song-author">Author / Artist</label>
              <input
                id="song-author"
                type="text"
                placeholder="Author / Artist"
                value={formData.author}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
              />
            </div>
            <div className="ps-studio-field">
              <label htmlFor="song-locale">Language</label>
              <select
                id="song-locale"
                value={formData.locale}
                onChange={(e) => setFormData({ ...formData, locale: e.target.value })}
              >
                <option value="en">English</option>
                <option value="zh">Chinese</option>
              </select>
            </div>
          </div>

          <div className="ps-studio-field">
            <label htmlFor="song-video">YouTube Video URL (Optional)</label>
            <input
              id="song-video"
              type="text"
              placeholder="YouTube Video URL (Optional)"
              value={formData.video_url || ''}
              onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
            />
          </div>

          <div className="ps-studio-field">
            <label htmlFor="song-lyrics">Lyrics & Chords</label>
            <textarea
              id="song-lyrics"
              placeholder="Paste lyrics and [C] [G] [Am] [F] chords..."
              value={formData.lyrics || ''}
              onChange={(e) => setFormData({ ...formData, lyrics: e.target.value })}
              rows={10}
              style={{ fontFamily: 'monospace' }}
            />
          </div>
        </section>

        {/* Right: Cover Image & Chord PDFs */}
        <div className="ps-studio-side-col">
          <section className="ps-studio-card">
            <h3 className="ps-studio-card-title">{t('studio_form.media_card')}</h3>

            <div className="ps-studio-field">
              <label htmlFor="song-image-url">Image URL (Optional)</label>
              <input
                id="song-image-url"
                type="text"
                placeholder="Image URL (Optional)"
                value={formData.image_url || ''}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
              />
            </div>

            <div className="ps-studio-dropzone">
              <span className="ps-studio-dropzone-pill">GOOGLE DRIVE PROXY (/Songs)</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} disabled={imageUploading} />
              {imageUploading && <span style={{ fontSize: '12px', color: '#71717a' }}>Uploading...</span>}
            </div>

            <div className="ps-studio-dropzone">
              <span className="ps-studio-dropzone-pill">
                Music Sheets / Chord PDFs ({musicSheets.length}/{MAX_SHEETS})
              </span>
              <input
                ref={sheetInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx,image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleSheetFilesSelect(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="ps-btn-outline"
                disabled={musicSheets.length >= MAX_SHEETS}
                onClick={() => sheetInputRef.current?.click()}
                style={{ fontSize: '12px' }}
              >
                + Add Chord PDF / Sheet
              </button>
            </div>

            {musicSheets.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {musicSheets.map((sheet) => (
                  <div
                    key={sheet.localId}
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
                      <FileIcon type={sheet.type} />
                      <span style={{ fontSize: '12px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sheet.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSheet(sheet.localId)}
                      disabled={sheet.status === 'uploading'}
                      style={{ background: 'none', border: 'none', color: '#ff4757', cursor: 'pointer', fontSize: '14px' }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </form>
  );
}

export default CreateEditSong;
