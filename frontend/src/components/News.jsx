import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function News({ token, BASE_URL, userRole }) {
  const { t } = useTranslation();
  const [news, setNews] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date'); // 'date' | 'name'
  const [sortOrder, setSortOrder] = useState('desc');
  const [statusBanner, setStatusBanner] = useState(null);
  const navigate = useNavigate();

  const canManageNews = ['admin', 'editor', 'developer'].includes(userRole);

  useEffect(() => {
    fetchNews();
  }, []);

  const fetchNews = async () => {
    try {
      const response = await fetch(`${BASE_URL}/api/news`);
      if (response.ok) {
        const data = await response.json();
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const upcoming = (Array.isArray(data) ? data : []).filter((item) => {
          const effectiveEnd = item.date_to ? new Date(item.date_to) : new Date(item.date_from);
          return effectiveEnd >= now;
        });
        setNews(upcoming);
      }
    } catch (error) {
      console.error('Error fetching news:', error);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm(t('news.confirm_delete'))) return;
    try {
      const res = await fetch(`${BASE_URL}/api/news/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setNews((prev) => prev.filter((n) => n.id !== id));
      } else {
        setStatusBanner({ type: 'error', text: t('news.alert.delete_failed') });
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const filteredNews = news
    .filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === 'name') {
        return sortOrder === 'asc'
          ? a.title.localeCompare(b.title)
          : b.title.localeCompare(a.title);
      }
      return sortOrder === 'asc'
        ? new Date(a.date_from) - new Date(b.date_from)
        : new Date(b.date_from) - new Date(a.date_from);
    });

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

  const featured = filteredNews[0] || null;
  const restNews = filteredNews.slice(1);

  return (
    <div className="ps-nd-page">
      {/* Top Bar */}
      <div className="ps-nd-topbar">
        <button type="button" onClick={() => navigate('/')} className="ps-nd-back">
          ← {t('news.upcoming_title')}
        </button>
        {canManageNews && (
          <button
            type="button"
            onClick={() => navigate('/news/create')}
            className="ps-btn-primary"
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            + {t('news.create_title')}
          </button>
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
        <button type="button" className="ps-nd-chip active">
          {t('news.detail_latest')}
        </button>
        <button type="button" className="ps-nd-chip" onClick={() => navigate('/news/past')}>
          {t('news.detail_archive')}
        </button>
        <button
          type="button"
          onClick={() => toggleSort('date')}
          className={`ps-chip-btn ${sortBy === 'date' ? 'active' : ''}`}
          style={{ padding: '5px 10px', fontSize: '11px' }}
        >
          {t('news.sort_date')} {sortBy === 'date' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </button>
        <button
          type="button"
          onClick={() => toggleSort('name')}
          className={`ps-chip-btn ${sortBy === 'name' ? 'active' : ''}`}
          style={{ padding: '5px 10px', fontSize: '11px' }}
        >
          {t('news.sort_name')} {sortBy === 'name' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder={t('news.search_placeholder')}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          padding: '9px 12px',
          borderRadius: '10px',
          border: '1px solid #e4e4e7',
          background: '#ffffff',
          boxSizing: 'border-box',
          fontSize: '13px',
        }}
      />

      {!featured ? (
        <div className="ps-nd-card" style={{ padding: '24px', textAlign: 'center', color: '#71717a', fontSize: '13px' }}>
          {t('news.empty')}
        </div>
      ) : (
        <>
          {/* Featured Article Card (PWA 10) */}
          <article
            className="ps-nd-card"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/news/${featured.id}`)}
          >
            <div className="ps-nd-cover">
              {featured.image_url && (
                <div
                  className="ps-nd-cover-bg"
                  style={{
                    backgroundImage: `url(${
                      featured.image_url.startsWith('http')
                        ? featured.image_url
                        : `${BASE_URL}${featured.image_url}`
                    })`,
                  }}
                  aria-hidden="true"
                />
              )}
              <span className="ps-nd-badge">{t('news.detail_announcement')}</span>
            </div>
            <div className="ps-nd-body">
              <h2 className="ps-nd-title">{featured.title}</h2>
              <p className="ps-nd-meta">{formatDateRange(featured)}</p>
              {featured.description && (
                <p
                  className="ps-nd-text"
                  style={{
                    margin: 0,
                    WebkitLineClamp: 3,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                  }}
                >
                  {featured.description}
                </p>
              )}
              <div className="ps-nd-actions">
                <button
                  type="button"
                  className="ps-nd-rsvp-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/news/${featured.id}`);
                  }}
                >
                  Read →
                </button>
                {canManageNews && (
                  <>
                    <button
                      type="button"
                      className="ps-btn-outline"
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/news/${featured.id}/edit`);
                      }}
                    >
                      {t('news.edit')}
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '5px 10px',
                        fontSize: '11px',
                        borderRadius: '8px',
                        border: '1px solid #dc3545',
                        background: 'transparent',
                        color: '#dc3545',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                      onClick={(e) => handleDelete(e, featured.id)}
                    >
                      {t('news.delete')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </article>

          {/* More Updates */}
          {restNews.length > 0 && (
            <>
              <h3 className="ps-nd-more-title">{t('news.detail_more')}</h3>
              <div className="ps-nd-more-list">
                {restNews.map((item) => (
                  <div
                    key={item.id}
                    className="ps-nd-more-card"
                    onClick={() => navigate(`/news/${item.id}`)}
                  >
                    <span className="ps-nd-more-card-title">{item.title}</span>
                    <span className="ps-nd-more-card-meta">{formatDateRange(item)}</span>
                    {canManageNews && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                        <button
                          type="button"
                          className="ps-btn-outline"
                          style={{ padding: '3px 8px', fontSize: '11px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/news/${item.id}/edit`);
                          }}
                        >
                          {t('news.edit')}
                        </button>
                        <button
                          type="button"
                          style={{
                            padding: '3px 8px',
                            fontSize: '11px',
                            borderRadius: '8px',
                            border: '1px solid #dc3545',
                            background: 'transparent',
                            color: '#dc3545',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                          onClick={(e) => handleDelete(e, item.id)}
                        >
                          {t('news.delete')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default News;
