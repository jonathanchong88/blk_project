import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import SalvationTeaching from './SalvationTeaching';
import SalvationFAQ from './SalvationFAQ';
import SalvationCommitmentForm from './SalvationCommitmentForm';

const CONNECT_CARDS = [
  {
    type: 'prayer',
    icon: '🙏',
    iconBg: 'rgba(254, 87, 8, 0.12)',
    titleKey: 'connect.card.prayer.title',
    descKey: 'connect.card.prayer.desc',
    ctaKey: 'connect.card.prayer.cta',
  },
  {
    type: 'cell_group',
    icon: '👥',
    iconBg: 'rgba(0, 123, 255, 0.12)',
    titleKey: 'connect.card.cell.title',
    descKey: 'connect.card.cell.desc',
    ctaKey: 'connect.card.cell.cta',
  },
  {
    type: 'serve',
    icon: '🎸',
    iconBg: 'rgba(22, 163, 74, 0.12)',
    titleKey: 'connect.card.serve.title',
    descKey: 'connect.card.serve.desc',
    ctaKey: 'connect.card.serve.cta',
  },
  {
    type: 'pastor',
    icon: '💬',
    iconBg: 'rgba(184, 125, 0, 0.14)',
    titleKey: 'connect.card.pastor.title',
    descKey: 'connect.card.pastor.desc',
    ctaKey: 'connect.card.pastor.cta',
  },
];

function Salvation({ BASE_URL }) {
  const { t } = useTranslation();
  const [activeCardType, setActiveCardType] = useState(null);
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="ps-connect-page">
      {/* Gold & Charcoal Next-Step Hero Card (matches 01e-pwa-connect-salvation.svg) */}
      <section className="ps-connect-hero" aria-label="Next Step Salvation">
        <span className="ps-connect-hero-eyebrow">{t('connect.hero.eyebrow')}</span>
        <h1 className="ps-connect-hero-title">{t('connect.hero.title')}</h1>
        <p className="ps-connect-hero-subtitle">{t('connect.hero.subtitle')}</p>
        <button
          type="button"
          className="ps-connect-hero-cta"
          onClick={() => setActiveCardType('salvation')}
        >
          {t('connect.hero.cta')}
        </button>
        <button
          type="button"
          className="ps-connect-guide-toggle"
          onClick={() => setShowGuide((prev) => !prev)}
        >
          {showGuide ? t('connect.hero.hide_guide') : t('connect.hero.learn_more')}
        </button>
      </section>

      {/* Connect Action Cards */}
      <section className="ps-connect-section" aria-label={t('connect.section.title')}>
        <h2 className="ps-connect-section-title">{t('connect.section.title')}</h2>
        <div className="ps-connect-cards">
          {CONNECT_CARDS.map((card) => (
            <button
              key={card.type}
              type="button"
              className="ps-connect-card"
              onClick={() => setActiveCardType(card.type)}
              data-testid={`connect-card-${card.type}`}
            >
              <span
                className="ps-connect-card-icon"
                style={{ backgroundColor: card.iconBg }}
                aria-hidden="true"
              >
                {card.icon}
              </span>
              <span className="ps-connect-card-body">
                <span className="ps-connect-card-title">{t(card.titleKey)}</span>
                <span className="ps-connect-card-desc">{t(card.descKey)}</span>
              </span>
              <span className="ps-connect-card-cta">{t(card.ctaKey)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Expandable Salvation Teaching & FAQ */}
      {showGuide && (
        <div className="ps-connect-guide-drawer">
          <SalvationTeaching />
          <SalvationFAQ />
        </div>
      )}

      {/* Interactive Modal / Sheet for Selected Connect Card */}
      {activeCardType && (
        <div
          className="ps-connect-modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="connect-form-modal"
        >
          <div className="ps-connect-modal-sheet">
            <SalvationCommitmentForm
              BASE_URL={BASE_URL}
              cardType={activeCardType}
              compact
              onClose={() => setActiveCardType(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Salvation;