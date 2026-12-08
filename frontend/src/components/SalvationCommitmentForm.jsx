import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const CARD_DECISION_DEFAULTS = {
  salvation: 'I followed Jesus today',
  prayer: 'Prayer Request',
  cell_group: 'Join a Cell Group',
  serve: 'Serve in Worship & Media',
  pastor: 'Message a Pastor',
};

function SalvationCommitmentForm({
  BASE_URL,
  cardType = 'salvation',
  onClose,
  compact = false,
}) {
  const { t } = useTranslation();
  const isSalvation = cardType === 'salvation';

  const decisions = [
    {
      value: 'I followed Jesus today',
      label: t('salvation.form.decision1.label'),
      desc: t('salvation.form.decision1.desc'),
    },
    {
      value: 'I want to learn more',
      label: t('salvation.form.decision2.label'),
      desc: t('salvation.form.decision2.desc'),
    },
    {
      value: 'I need prayer',
      label: t('salvation.form.decision3.label'),
      desc: t('salvation.form.decision3.desc'),
    },
  ];

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    decision_type: CARD_DECISION_DEFAULTS[cardType] || 'I followed Jesus today',
    notes: '',
  });
  const [status, setStatus] = useState('idle');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      decision_type: CARD_DECISION_DEFAULTS[cardType] || 'I followed Jesus today',
      notes: '',
    }));
    setStatus('idle');
    setValidationError('');
  }, [cardType]);

  const cardHeaderByType = {
    salvation: {
      eyebrow: t('connect.hero.eyebrow'),
      title: t('salvation.form.title'),
      subtitle: t('salvation.form.subtitle'),
    },
    prayer: {
      eyebrow: t('connect.section.title'),
      title: t('connect.card.prayer.title'),
      subtitle: t('connect.card.prayer.desc'),
    },
    cell_group: {
      eyebrow: t('connect.section.title'),
      title: t('connect.card.cell.title'),
      subtitle: t('connect.card.cell.desc'),
    },
    serve: {
      eyebrow: t('connect.section.title'),
      title: t('connect.card.serve.title'),
      subtitle: t('connect.card.serve.desc'),
    },
    pastor: {
      eyebrow: t('connect.section.title'),
      title: t('connect.card.pastor.title'),
      subtitle: t('connect.card.pastor.desc'),
    },
  };

  const headerInfo = cardHeaderByType[cardType] || cardHeaderByType.salvation;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');
    if (isSalvation && !formData.decision_type) {
      setValidationError(t('salvation.form.alert'));
      return;
    }
    setStatus('submitting');
    try {
      const res = await fetch(`${BASE_URL}/api/salvation/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          card_type: cardType,
        }),
      });
      setStatus(res.ok ? 'success' : 'error');
    } catch {
      setStatus('error');
    }
  };

  if (status === 'success') {
    return (
      <div
        className={compact ? 'ps-connect-form-success' : 'salvation-form-root'}
        id="commitment"
      >
        <div className="ps-connect-success-badge">✨</div>
        <h2 className="ps-connect-success-title">
          {t('salvation.form.success.title')}
        </h2>
        <p className="ps-connect-success-desc">
          {t('salvation.form.success.desc')}
        </p>
        <div className="ps-connect-success-actions">
          <button
            type="button"
            className="ps-connect-btn-secondary"
            onClick={() => {
              setFormData({
                first_name: '',
                last_name: '',
                email: '',
                phone: '',
                decision_type: CARD_DECISION_DEFAULTS[cardType] || 'I followed Jesus today',
                notes: '',
              });
              setStatus('idle');
            }}
          >
            {t('connect.form.send_another')}
          </button>
          {onClose && (
            <button
              type="button"
              className="ps-connect-btn-primary"
              onClick={onClose}
            >
              {t('connect.form.close')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={compact ? 'ps-connect-form-compact' : 'salvation-form-root'} id="commitment">
      <div className="ps-connect-form-header">
        <div>
          <p className="ps-connect-form-eyebrow">{headerInfo.eyebrow}</p>
          <h2 className="ps-connect-form-title">{headerInfo.title}</h2>
          <p className="ps-connect-form-subtitle">{headerInfo.subtitle}</p>
        </div>
        {onClose && (
          <button
            type="button"
            className="ps-connect-modal-close"
            onClick={onClose}
            aria-label={t('connect.form.close')}
          >
            ✕
          </button>
        )}
      </div>

      {isSalvation && (
        <div className="ps-connect-decision-list">
          {decisions.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setFormData({ ...formData, decision_type: d.value })}
              className={`ps-connect-decision-card${
                formData.decision_type === d.value ? ' selected' : ''
              }`}
            >
              <span className="ps-connect-radio" aria-hidden="true">
                {formData.decision_type === d.value && <span className="ps-connect-radio-dot" />}
              </span>
              <span>
                <span className="ps-connect-decision-label">{d.label}</span>
                <span className="ps-connect-decision-desc">{d.desc}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-connect-form">
        <div className="ps-connect-form-grid">
          <div className="ps-connect-field">
            <label htmlFor="connect-first-name">{t('salvation.form.first_name')}</label>
            <input
              id="connect-first-name"
              type="text"
              placeholder="Jane"
              required
              value={formData.first_name}
              onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
            />
          </div>
          <div className="ps-connect-field">
            <label htmlFor="connect-last-name">{t('salvation.form.last_name')}</label>
            <input
              id="connect-last-name"
              type="text"
              placeholder="Doe"
              required
              value={formData.last_name}
              onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
            />
          </div>
        </div>

        <div className="ps-connect-field">
          <label htmlFor="connect-email">{t('salvation.form.email')}</label>
          <input
            id="connect-email"
            type="email"
            placeholder="jane@example.com"
            required
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
        </div>

        <div className="ps-connect-field">
          <label htmlFor="connect-phone">
            {t('salvation.form.phone')}{' '}
            <span className="ps-connect-optional">{t('salvation.form.optional')}</span>
          </label>
          <input
            id="connect-phone"
            type="tel"
            placeholder="+60 12-345 6789"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />
        </div>

        <div className="ps-connect-field">
          <label htmlFor="connect-notes">
            {t('connect.form.notes_label')}{' '}
            <span className="ps-connect-optional">{t('salvation.form.optional')}</span>
          </label>
          <textarea
            id="connect-notes"
            rows={3}
            placeholder={t('connect.form.notes_placeholder')}
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        {validationError && (
          <p className="ps-connect-error" role="alert">
            {validationError}
          </p>
        )}

        {status === 'error' && (
          <p className="ps-connect-error" role="alert">
            {t('salvation.form.error')}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="ps-connect-submit-btn"
        >
          {status === 'submitting'
            ? t('salvation.form.submitting')
            : isSalvation
            ? t('salvation.form.submit')
            : t('connect.form.submit_connect')}
        </button>
      </form>
    </div>
  );
}

export default SalvationCommitmentForm;