import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import UserList from './UserList';
import WorshipSchedule from './WorshipSchedule';
import SalvationList from './SalvationList';
import WelcomeManager from './WelcomeManager';

export function StudioOverview({ token, BASE_URL, userRole, currentUserId }) {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.overview_title')}</h1>
        <p>{t('studio.overview_desc')}</p>
      </div>
      <div className="studio-card">
        <UserList
          token={token}
          BASE_URL={BASE_URL}
          userRole={userRole}
          currentUserId={currentUserId}
        />
      </div>
    </section>
  );
}

export function StudioWorship({ token, BASE_URL }) {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.worship_title')}</h1>
        <p>{t('studio.worship_desc')}</p>
      </div>
      <div className="studio-quick-grid">
        <Link to="/worship/band" className="studio-quick-card">
          <strong>{t('sidebar.worship.band')}</strong>
          <span>Manage worship team members and roles</span>
        </Link>
        <Link to="/worship/songs/create" className="studio-quick-card">
          <strong>+ {t('sidebar.worship.songs')}</strong>
          <span>Add a new worship song or chord chart</span>
        </Link>
      </div>
      <div className="studio-card">
        <WorshipSchedule token={token} BASE_URL={BASE_URL} />
      </div>
    </section>
  );
}

export function StudioScannerPlaceholder() {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.scanner_title')}</h1>
        <p>{t('studio.scanner_desc')}</p>
      </div>
      <div className="studio-card">
        <p style={{ margin: 0, color: 'var(--ps-text-muted)' }}>
          {t('studio.scanner_desc')}
        </p>
      </div>
    </section>
  );
}

export function StudioCms({ token, BASE_URL }) {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.cms_title')}</h1>
        <p>{t('studio.cms_desc')}</p>
      </div>
      <div className="studio-quick-grid">
        <Link to="/events/create" className="studio-quick-card">
          <strong>+ {t('sidebar.events')}</strong>
          <span>Create or update church events</span>
        </Link>
        <Link to="/news/create" className="studio-quick-card">
          <strong>+ {t('sidebar.news')}</strong>
          <span>Publish a new church announcement</span>
        </Link>
        <Link to="/worship/songs/create" className="studio-quick-card">
          <strong>+ {t('sidebar.worship.songs')}</strong>
          <span>Add teaching or worship song resources</span>
        </Link>
      </div>
      <div className="studio-card">
        <WelcomeManager token={token} BASE_URL={BASE_URL} />
      </div>
    </section>
  );
}

export function StudioCrm({ token, BASE_URL }) {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.crm_title')}</h1>
        <p>{t('studio.crm_desc')}</p>
      </div>
      <div className="studio-card">
        <SalvationList token={token} BASE_URL={BASE_URL} />
      </div>
    </section>
  );
}
