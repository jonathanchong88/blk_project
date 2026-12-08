import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { STUDIO_ROLES } from './ProtectedRoute';

const PAGE_SIZE = 12;
const CATEGORIES = ['all', 'Sunday', 'Youth', 'Outreach'];

function formatAlbumDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function Activities({ token, BASE_URL, userRole = null, clientMode = false }) {
  const { t } = useTranslation();
  const canManageGallery = Boolean(!clientMode && token && STUDIO_ROLES.includes(userRole));

  const [albums, setAlbums] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedAlbum, setSelectedAlbum] = useState(null);

  const [images, setImages] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState('desc');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Upload modal (Studio / non-clientMode only)
  const [showUpload, setShowUpload] = useState(false);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [batchUploading, setBatchUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef();

  // Lightbox + touch swipe
  const [lightbox, setLightbox] = useState(null); // { url, name, index }
  const touchStartX = useRef(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchGallery = useCallback(
    async (pg, sortOrder, albumId = null) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          page: String(pg),
          limit: String(PAGE_SIZE),
          sort: sortOrder,
        });
        if (albumId) {
          params.set('album_id', String(albumId));
        }
        const res = await fetch(`${BASE_URL}/api/gallery?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || data.message || 'Failed to load');

        if (!albumId && Array.isArray(data.albums)) {
          setAlbums(data.albums);
        }
        setImages(data.images || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [BASE_URL]
  );

  useEffect(() => {
    fetchGallery(page, sort, selectedAlbum?.id || null);
  }, [page, sort, selectedAlbum?.id, fetchGallery]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight' && lightbox.index < images.length - 1) {
        const nextIdx = lightbox.index + 1;
        setLightbox({ ...images[nextIdx], index: nextIdx });
      }
      if (e.key === 'ArrowLeft' && lightbox.index > 0) {
        const prevIdx = lightbox.index - 1;
        setLightbox({ ...images[prevIdx], index: prevIdx });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox, images]);

  const handleSort = (val) => {
    setSort(val);
    setPage(1);
  };

  const handleOpenAlbum = (album) => {
    setSelectedAlbum(album);
    setPage(1);
  };

  const handleBackToAlbums = () => {
    setSelectedAlbum(null);
    setPage(1);
  };

  // File upload helpers (when canManageGallery is true)
  const handleFilesSelect = (files) => {
    const newFiles = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (newFiles.length === 0) return;
    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadFiles((prev) => [
          ...prev,
          {
            file,
            preview: e.target.result,
            id: Math.random().toString(36).slice(2, 11),
            status: 'pending',
            error: '',
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const resetUpload = () => {
    setUploadFiles([]);
    setShowUpload(false);
    setBatchUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpload = async () => {
    if (uploadFiles.length === 0) return;
    setBatchUploading(true);
    const updatedFiles = [...uploadFiles];

    for (let i = 0; i < updatedFiles.length; i++) {
      if (updatedFiles[i].status === 'success') continue;
      updatedFiles[i].status = 'uploading';
      setUploadFiles([...updatedFiles]);
      try {
        const res = await fetch(`${BASE_URL}/api/gallery`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            image: updatedFiles[i].preview,
            filename: updatedFiles[i].file.name,
            album_id: selectedAlbum?.id || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || data.error || 'Upload failed');
        updatedFiles[i].status = 'success';
      } catch (err) {
        updatedFiles[i].status = 'error';
        updatedFiles[i].error = err.message;
      }
      setUploadFiles([...updatedFiles]);
    }

    setBatchUploading(false);
    if (updatedFiles.every((f) => f.status === 'success')) {
      setTimeout(() => {
        resetUpload();
        fetchGallery(1, sort, selectedAlbum?.id || null);
      }, 500);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${BASE_URL}/api/gallery/${encodeURIComponent(deleteTarget.name)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || data.error || 'Delete failed');
      }
      setDeleteTarget(null);
      fetchGallery(page, sort, selectedAlbum?.id || null);
    } catch (err) {
      alert(`Failed to delete: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const visibleAlbums =
    selectedCategory === 'all'
      ? albums
      : albums.filter(
          (a) => (a.category || '').toLowerCase() === selectedCategory.toLowerCase()
        );

  const showAlbumGrid = !selectedAlbum && albums.length > 0;

  return (
    <div className="gallery-page">
      {/* Header */}
      <div className="gallery-header">
        <div>
          <span className="sr-only">Activities</span>
          {selectedAlbum && (
            <button
              type="button"
              className="gallery-back-btn"
              onClick={handleBackToAlbums}
            >
              ← {t('gallery.back_to_albums')}
            </button>
          )}
          <h1 className="gallery-title">
            {selectedAlbum ? selectedAlbum.title : t('gallery.title')}
          </h1>
          <p className="gallery-subtitle">
            {selectedAlbum
              ? `${selectedAlbum.category || 'Sunday'} • ${total} ${t('gallery.photos_unit')}`
              : t('gallery.subtitle')}
          </p>
        </div>

        <div className="gallery-controls">
          {!showAlbumGrid && (
            <div className="gallery-sort-group">
              <button
                type="button"
                className={`gallery-sort-btn ${sort === 'desc' ? 'active' : ''}`}
                onClick={() => handleSort('desc')}
              >
                {t('gallery.newest')}
              </button>
              <button
                type="button"
                className={`gallery-sort-btn ${sort === 'asc' ? 'active' : ''}`}
                onClick={() => handleSort('asc')}
              >
                {t('gallery.oldest')}
              </button>
            </div>
          )}

          {canManageGallery && (
            <button
              type="button"
              className="gallery-upload-btn"
              onClick={() => setShowUpload(true)}
            >
              + {t('gallery.upload')}
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Chips (Album Grid mode) */}
      {showAlbumGrid && (
        <div className="gallery-chips" role="tablist" aria-label="Album categories">
          {CATEGORIES.map((cat) => {
            const label =
              cat === 'all'
                ? t('gallery.cat_all')
                : cat === 'Sunday'
                  ? t('gallery.cat_sunday')
                  : cat === 'Youth'
                    ? t('gallery.cat_youth')
                    : t('gallery.cat_outreach');
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                className={`gallery-chip ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <div className="gallery-error" role="alert">
          {error}
        </div>
      )}

      {loading && <div className="gallery-loading">{t('gallery.loading')}</div>}

      {/* 2-Column Google Drive Album Grid */}
      {!loading && showAlbumGrid && (
        visibleAlbums.length === 0 ? (
          <div className="gallery-empty">{t('gallery.empty_category')}</div>
        ) : (
          <div className="gallery-albums-grid">
            {visibleAlbums.map((album) => {
              const coverSrc = album.cover_url
                ? album.cover_url.startsWith('http')
                  ? album.cover_url
                  : `${BASE_URL}${album.cover_url}`
                : null;
              return (
                <button
                  key={album.id}
                  type="button"
                  className="gallery-album-card"
                  onClick={() => handleOpenAlbum(album)}
                >
                  <div className="gallery-album-cover">
                    {coverSrc ? (
                      <img src={coverSrc} alt={album.title} loading="lazy" />
                    ) : (
                      <div className="gallery-album-placeholder">📷</div>
                    )}
                    <span className="gallery-drive-badge">DRIVE</span>
                  </div>
                  <div className="gallery-album-info">
                    <div className="gallery-album-title">{album.title}</div>
                    <div className="gallery-album-meta">
                      {album.photo_count ?? 0} {t('gallery.photos_unit')} •{' '}
                      {formatAlbumDate(album.album_date)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Photo Grid (Album Detail or flat Drive fallback) */}
      {!loading && !showAlbumGrid && images.length === 0 && !error && (
        <div className="gallery-empty">{t('gallery.empty_photos')}</div>
      )}

      {!loading && !showAlbumGrid && images.length > 0 && (
        <div className="gallery-grid">
          {images.map((img, idx) => {
            const fullUrl = img.url.startsWith('http') ? img.url : `${BASE_URL}${img.url}`;
            return (
              <div
                key={img.name || idx}
                className="gallery-card"
                onClick={() => setLightbox({ url: fullUrl, name: img.name, index: idx })}
              >
                <img src={fullUrl} alt={img.name} loading="lazy" />
                {canManageGallery && (
                  <button
                    type="button"
                    className="gallery-delete-btn"
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(img);
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!showAlbumGrid && totalPages > 1 && (
        <div className="gallery-pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="gallery-page-btn"
          >
            ← {t('gallery.prev')}
          </button>
          <span className="gallery-page-info">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="gallery-page-btn"
          >
            {t('gallery.next')} →
          </button>
        </div>
      )}

      {/* Mobile-Friendly Swipeable Lightbox */}
      {lightbox && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.changedTouches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const delta = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (delta < -40 && lightbox.index < images.length - 1) {
              const nextIdx = lightbox.index + 1;
              const nextImg = images[nextIdx];
              const nextUrl = nextImg.url.startsWith('http') ? nextImg.url : `${BASE_URL}${nextImg.url}`;
              setLightbox({ url: nextUrl, name: nextImg.name, index: nextIdx });
            } else if (delta > 40 && lightbox.index > 0) {
              const prevIdx = lightbox.index - 1;
              const prevImg = images[prevIdx];
              const prevUrl = prevImg.url.startsWith('http') ? prevImg.url : `${BASE_URL}${prevImg.url}`;
              setLightbox({ url: prevUrl, name: prevImg.name, index: prevIdx });
            }
          }}
        >
          <button
            type="button"
            aria-label="Close lightbox"
            className="gallery-lb-close"
            onClick={() => setLightbox(null)}
          >
            ✕
          </button>
          {lightbox.index > 0 && (
            <button
              type="button"
              aria-label="Previous photo"
              className="gallery-lb-nav gallery-lb-prev"
              onClick={(e) => {
                e.stopPropagation();
                const prevIdx = lightbox.index - 1;
                const prevImg = images[prevIdx];
                const prevUrl = prevImg.url.startsWith('http') ? prevImg.url : `${BASE_URL}${prevImg.url}`;
                setLightbox({ url: prevUrl, name: prevImg.name, index: prevIdx });
              }}
            >
              ‹
            </button>
          )}
          <img
            src={lightbox.url}
            alt={lightbox.name}
            className="gallery-lb-img"
            onClick={(e) => e.stopPropagation()}
          />
          {lightbox.index < images.length - 1 && (
            <button
              type="button"
              aria-label="Next photo"
              className="gallery-lb-nav gallery-lb-next"
              onClick={(e) => {
                e.stopPropagation();
                const nextIdx = lightbox.index + 1;
                const nextImg = images[nextIdx];
                const nextUrl = nextImg.url.startsWith('http') ? nextImg.url : `${BASE_URL}${nextImg.url}`;
                setLightbox({ url: nextUrl, name: nextImg.name, index: nextIdx });
              }}
            >
              ›
            </button>
          )}
          <div className="gallery-lb-counter">
            {lightbox.index + 1} / {images.length}
          </div>
        </div>
      )}

      {/* Upload Modal (non-clientMode admin only) */}
      {showUpload && canManageGallery && (
        <div className="gallery-modal-backdrop" onClick={resetUpload}>
          <div className="gallery-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('gallery.upload')}</h3>
            <div
              className={`gallery-dropzone ${dragOver ? 'drag-over' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFilesSelect(e.dataTransfer.files);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => handleFilesSelect(e.target.files)}
              />
              <p>{t('gallery.dropzone_hint')}</p>
            </div>
            <div className="gallery-modal-actions">
              <button type="button" onClick={resetUpload} disabled={batchUploading}>
                {t('planner.cancel')}
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={uploadFiles.length === 0 || batchUploading}
              >
                {batchUploading ? t('gallery.uploading') : `${t('gallery.upload')} (${uploadFiles.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && canManageGallery && (
        <div className="gallery-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="gallery-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('gallery.delete_photo')}</h3>
            <p>{t('gallery.delete_confirm')}</p>
            <div className="gallery-modal-actions">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                {t('planner.cancel')}
              </button>
              <button type="button" onClick={handleDelete} disabled={deleting}>
                {deleting ? t('gallery.deleting') : t('gallery.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Activities;
