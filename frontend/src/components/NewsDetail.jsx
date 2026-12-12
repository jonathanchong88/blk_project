import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// Linkify helper: convert URLs in plain text to clickable <a> tags
function Linkify({ text }) {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return (
    <>
      {parts.map((part, i) =>
        urlRegex.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="ps-article-link">
            {part}
          </a>
        ) : (
          <span key={i} style={{ whiteSpace: 'pre-wrap' }}>{part}</span>
        )
      )}
    </>
  );
}

// File type icon
function FileIcon({ type }) {
  if (!type) return <span>📎</span>;
  if (type.startsWith('image/')) return <span>🖼️</span>;
  if (type === 'application/pdf') return <span>📄</span>;
  if (type.includes('word') || type.includes('document')) return <span>📝</span>;
  if (type.includes('presentation') || type.includes('powerpoint')) return <span>📊</span>;
  if (type.includes('sheet') || type.includes('excel')) return <span>📋</span>;
  return <span>📎</span>;
}

function NewsDetail({ token, BASE_URL, userRole }) {
  const { t } = useTranslation();
  const [newsItem, setNewsItem] = useState(null);
  const [moreNews, setMoreNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();
  const { id } = useParams();

  const canManageNews = ['admin', 'editor', 'developer'].includes(userRole);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const fetchNews = async () => {
      try {
        const [itemRes, listRes] = await Promise.all([
          fetch(`${BASE_URL}/api/news/${id}`),
          fetch(`${BASE_URL}/api/news`).catch(() => null),
        ]);

        if (!active) return;

        if (itemRes.ok) {
          const data = await itemRes.json();
          setNewsItem(data);
        } else {
          navigate('/news');
          return;
        }

        if (listRes?.ok) {
          const all = await listRes.json();
          if (Array.isArray(all)) {
            setMoreNews(all.filter((n) => String(n.id) !== String(id)).slice(0, 3));
          }
        }
      } catch (err) {
        console.error('Error fetching news detail:', err);
        navigate('/news');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchNews();

    return () => {
      active = false;
    };
  }, [id, BASE_URL, navigate]);

  const handleDelete = async () => {
    if (!window.confirm(t('news.confirm_delete'))) return;
    try {
      const res = await fetch(`${BASE_URL}/api/news/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        navigate('/news');
      } else {
        setStatusBanner({ type: 'error', text: t('news.alert.delete_failed') });
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/news/${id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: newsItem?.title || 'Power Station', url: shareUrl });
        return;
      }
      await navigator.clipboard?.writeText(shareUrl);
      setStatusBanner({ type: 'success', text: t('news.detail_copied') });
    } catch {
      // ignore cancelled share
    }
  };

  const handleDownload = (doc) => {
    const a = document.createElement('a');
    a.href = `${BASE_URL}${doc.url}`;
    a.download = doc.name || 'document';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatDateRange = (item) => {
    const from = new Date(item.date_from).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    if (!item.date_to) return from;
    const to = new Date(item.date_to).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${from} — ${to}`;
  };

  if (loading) return <div style={{ padding: '2rem' }}>{t('news.loading')}</div>;
  if (!newsItem) return <div style={{ padding: '2rem' }}>{t('news.not_found')}</div>;

  const documents = Array.isArray(newsItem.documents) ? newsItem.documents : [];
  const coverImageUrl = newsItem.image_url
    ? newsItem.image_url.startsWith('http')
      ? newsItem.image_url
      : `${BASE_URL}${newsItem.image_url}`
    : null;

  return (
    <div className="ps-nd-page">
      {/* Top Bar */}
      <div className="ps-nd-topbar">
        <button type="button" onClick={() => navigate('/news')} className="ps-nd-back">
          ← {t('news.back_to_news')}
        </button>
        {canManageNews && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => navigate(`/news/${id}/edit`)}
              className="ps-btn-outline"
              style={{ padding: '4px 10px', fontSize: '12px' }}
            >
              {t('news.edit')}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '8px',
                border: '1px solid #dc3545',
                background: 'transparent',
                color: '#dc3545',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {t('news.delete')}
            </button>
          </div>
        )}
      </div>

      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="ps-nd-chips">
        <button type="button" className="ps-nd-chip active" onClick={() => navigate('/news')}>
          {t('news.detail_latest')}
        </button>
        <button type="button" className="ps-nd-chip" onClick={() => navigate('/news/past')}>
          {t('news.detail_archive')}
        </button>
      </div>

      {/* Article Detail Card */}
      <article className="ps-nd-card" data-testid="news-detail-card">
        <div className="ps-nd-cover">
          {coverImageUrl && (
            <div
              className="ps-nd-cover-bg"
              style={{ backgroundImage: `url(${coverImageUrl})` }}
              aria-hidden="true"
            />
          )}
          <span className="ps-nd-badge">{t('news.detail_announcement')}</span>
        </div>

        <div className="ps-nd-body">
          <h1 className="ps-nd-title">{newsItem.title}</h1>
          <p className="ps-nd-meta">{formatDateRange(newsItem)}</p>

          {newsItem.description && (
            <div className="ps-nd-text">
              <Linkify text={newsItem.description} />
            </div>
          )}

          <div className="ps-nd-actions">
            <button type="button" className="ps-nd-share-btn" onClick={handleShare}>
              {t('news.detail_share')}
            </button>
            <button type="button" className="ps-nd-rsvp-btn" onClick={() => navigate('/events')}>
              {t('news.detail_rsvp_cta')}
            </button>
          </div>

          {documents.length > 0 && (
            <div style={{ marginTop: '10px', paddingTop: '12px', borderTop: '1px solid #f4f4f5' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 700, color: '#18181b' }}>
                {t('news.attachments')}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {documents.map((doc, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      backgroundColor: '#f8f9fa',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <FileIcon type={doc.type} />
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {doc.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownload(doc)}
                      className="ps-btn-primary"
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                    >
                      {t('news.download')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>

      {/* More Updates */}
      {moreNews.length > 0 && (
        <>
          <h2 className="ps-nd-more-title">{t('news.detail_more')}</h2>
          <div className="ps-nd-more-list">
            {moreNews.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ps-nd-more-card"
                onClick={() => navigate(`/news/${item.id}`)}
              >
                <span className="ps-nd-more-card-title">{item.title}</span>
                <span className="ps-nd-more-card-meta">{formatDateRange(item)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default NewsDetail;
