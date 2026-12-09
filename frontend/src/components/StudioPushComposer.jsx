import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Clock, Send, Smartphone, Sparkles } from 'lucide-react';

const DEEP_LINK_PRESETS = ['/events', '/teaching', '/connect', '/gallery'];

const QUICK_TEMPLATES = [
  {
    key: 'sunday',
    labelKey: 'push.templates.sunday_label',
    titleKey: 'push.templates.sunday_title',
    bodyKey: 'push.templates.sunday_body',
    audience: 'all',
    url: '/events',
  },
  {
    key: 'worship',
    labelKey: 'push.templates.worship_label',
    titleKey: 'push.templates.worship_title',
    bodyKey: 'push.templates.worship_body',
    audience: 'worship',
    url: '/',
  },
  {
    key: 'teaching',
    labelKey: 'push.templates.teaching_label',
    titleKey: 'push.templates.teaching_title',
    bodyKey: 'push.templates.teaching_body',
    audience: 'all',
    url: '/teaching',
  },
];

function StudioPushComposer({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [stats, setStats] = useState({
    total_subscribers: 0,
    audiences: { all: 0, worship: 0, leaders: 0 },
  });
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('/events');
  const [sendingMode, setSendingMode] = useState(null); // 'self' | 'broadcast' | null
  const [deliveryResult, setDeliveryResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [history, setHistory] = useState([]);

  const fetchHistory = useCallback(() => {
    if (!token) return;
    fetch(`${BASE_URL}/api/notifications/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setHistory(data);
      })
      .catch(() => {});
  }, [token, BASE_URL]);

  useEffect(() => {
    let active = true;
    if (!token) return;

    fetch(`${BASE_URL}/api/notifications/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setStats({
          total_subscribers: data.total_subscribers ?? 0,
          audiences: {
            all: data.audiences?.all ?? data.total_subscribers ?? 0,
            worship: data.audiences?.worship ?? 0,
            leaders: data.audiences?.leaders ?? 0,
          },
        });
      })
      .catch(() => {});

    fetchHistory();

    return () => {
      active = false;
    };
  }, [token, BASE_URL, fetchHistory]);

  const applyTemplate = (tpl) => {
    setTitle(t(tpl.titleKey));
    setBody(t(tpl.bodyKey));
    setAudience(tpl.audience);
    setUrl(tpl.url);
    setErrorMsg('');
  };

  const sendPush = async (targetAudience) => {
    setErrorMsg('');
    setDeliveryResult(null);

    if (!title.trim() || !body.trim()) {
      setErrorMsg(t('push.composer.validation_error'));
      return;
    }

    setSendingMode(targetAudience === 'self' ? 'self' : 'broadcast');
    try {
      const res = await fetch(`${BASE_URL}/api/notifications/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          url: url.trim() || '/',
          audience: targetAudience,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || t('push.composer.send_error'));
      }

      setDeliveryResult({
        mode: targetAudience === 'self' ? 'self' : 'broadcast',
        sent: data.sent ?? 0,
        failed: data.failed ?? 0,
        pruned: data.pruned ?? 0,
      });
      fetchHistory();
    } catch (err) {
      setErrorMsg(err.message || t('push.composer.send_error'));
    } finally {
      setSendingMode(null);
    }
  };

  const previewTitle = title.trim() || t('push.composer.preview_title_placeholder');
  const previewBody = body.trim() || t('push.composer.preview_body_placeholder');

  return (
    <div className="studio-push-composer" data-testid="studio-push-composer">
      <div className="studio-push-header">
        <div className="studio-push-title-row">
          <Bell size={18} aria-hidden="true" />
          <h2>{t('push.composer.title')}</h2>
        </div>
        <span className="studio-push-sub-badge" data-testid="push-subscriber-count">
          {t('push.composer.subscribers_badge', { count: stats.total_subscribers })}
        </span>
      </div>

      <div className="studio-push-templates">
        <span className="studio-push-templates-label">
          <Sparkles size={13} aria-hidden="true" />
          <span>{t('push.templates.label')}</span>
        </span>
        <div className="studio-push-presets">
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              className="studio-push-preset-pill"
              onClick={() => applyTemplate(tpl)}
            >
              {t(tpl.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="studio-push-field">
        <label htmlFor="push-audience">{t('push.composer.audience_label')}</label>
        <select
          id="push-audience"
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
        >
          <option value="all">
            {t('push.composer.audience_all', { count: stats.audiences.all })}
          </option>
          <option value="worship">
            {t('push.composer.audience_worship', { count: stats.audiences.worship })}
          </option>
          <option value="leaders">
            {t('push.composer.audience_leaders', { count: stats.audiences.leaders })}
          </option>
        </select>
      </div>

      <div className="studio-push-field">
        <label htmlFor="push-title">{t('push.composer.title_label')}</label>
        <input
          id="push-title"
          type="text"
          placeholder={t('push.composer.title_placeholder')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="studio-push-field">
        <label htmlFor="push-body">{t('push.composer.body_label')}</label>
        <textarea
          id="push-body"
          rows={3}
          placeholder={t('push.composer.body_placeholder')}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>

      <div className="studio-push-field">
        <label htmlFor="push-url">{t('push.composer.url_label')}</label>
        <input
          id="push-url"
          type="text"
          placeholder="/events/christmas-eve-2026"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <div className="studio-push-presets">
          {DEEP_LINK_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`studio-push-preset-pill${url === preset ? ' active' : ''}`}
              onClick={() => setUrl(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Live Mobile Push Preview Card */}
      <div className="studio-push-preview" aria-label="Live push preview">
        <div className="studio-push-preview-meta">
          <Smartphone size={13} aria-hidden="true" />
          <span>POWER STATION 活力站 • NOW</span>
        </div>
        <strong className="studio-push-preview-title" data-testid="push-preview-title">
          {previewTitle}
        </strong>
        <p className="studio-push-preview-body" data-testid="push-preview-body">
          {previewBody}
        </p>
        <span className="studio-push-preview-route">{url || '/'}</span>
      </div>

      {errorMsg && (
        <div className="studio-push-error" role="alert">
          {errorMsg}
        </div>
      )}

      {deliveryResult && (
        <div className="studio-push-success" role="status" data-testid="push-delivery-result">
          {deliveryResult.mode === 'self'
            ? t('push.composer.test_sent', {
                sent: deliveryResult.sent,
                failed: deliveryResult.failed,
              })
            : t('push.composer.broadcast_sent', {
                sent: deliveryResult.sent,
                failed: deliveryResult.failed,
                pruned: deliveryResult.pruned,
              })}
        </div>
      )}

      <div className="studio-push-actions">
        <button
          type="button"
          className="studio-push-btn-secondary"
          disabled={sendingMode !== null}
          onClick={() => sendPush('self')}
        >
          {sendingMode === 'self'
            ? t('push.composer.sending')
            : t('push.composer.send_test')}
        </button>
        <button
          type="button"
          className="studio-push-btn-primary"
          disabled={sendingMode !== null}
          onClick={() => sendPush(audience)}
        >
          <Send size={14} aria-hidden="true" />
          <span>
            {sendingMode === 'broadcast'
              ? t('push.composer.sending')
              : t('push.composer.send_now')}
          </span>
        </button>
      </div>

      {/* Recent Broadcast History */}
      <div className="studio-push-history" aria-label={t('push.history.title')}>
        <h3 className="studio-push-history-title">
          <Clock size={14} aria-hidden="true" />
          <span>{t('push.history.title')}</span>
        </h3>
        {history.length === 0 ? (
          <p className="studio-push-history-empty">{t('push.history.empty')}</p>
        ) : (
          <div className="studio-push-history-list">
            {history.slice(0, 8).map((item, idx) => (
              <div key={item.id || idx} className="studio-push-history-row">
                <div className="studio-push-history-main">
                  <strong>{item.title}</strong>
                  <span className="studio-push-history-meta">
                    {item.sent_by_name ? `${item.sent_by_name} • ` : ''}
                    {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                  </span>
                </div>
                <div className="studio-push-history-badges">
                  <span className="studio-push-audience-badge">{item.audience || 'all'}</span>
                  <span className="studio-push-counts">
                    {item.delivered_count ?? 0} {t('push.history.delivered')}
                    {(item.failed_count ?? 0) > 0
                      ? ` / ${item.failed_count} ${t('push.history.failed')}`
                      : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default StudioPushComposer;
