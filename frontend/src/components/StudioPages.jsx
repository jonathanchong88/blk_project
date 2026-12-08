import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import UserList from './UserList';
import WorshipSchedule from './WorshipSchedule';
import SalvationList from './SalvationList';
import StudioQrScanner from './StudioQrScanner';
import StudioCmsManager from './StudioCmsManager';
import StudioPushComposer from './StudioPushComposer';

export function StudioOverview({ token, BASE_URL, userRole, currentUserId }) {
  const { t } = useTranslation();
  const [kpis, setKpis] = useState({
    pendingApprovals: 0,
    upcomingEvents: 0,
    worshipVolunteers: 0,
    salvationDecisions: 0,
  });

  useEffect(() => {
    let active = true;
    if (!token) return;

    const headers = { Authorization: `Bearer ${token}` };
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    Promise.all([
      fetch(`${BASE_URL}/api/users`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/events`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/worship/team`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/salvation/commitments`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ]).then(([usersData, eventsData, teamData, salvationData]) => {
      if (!active) return;
      const users = Array.isArray(usersData) ? usersData : [];
      const events = Array.isArray(eventsData) ? eventsData : [];
      const team = Array.isArray(teamData) ? teamData : [];
      const commitments = Array.isArray(salvationData) ? salvationData : [];

      setKpis({
        pendingApprovals: users.filter((u) => u.is_active === false).length,
        upcomingEvents: events.filter((ev) => new Date(ev.date) >= todayStart).length,
        worshipVolunteers: team.length,
        salvationDecisions: commitments.length,
      });
    });

    return () => {
      active = false;
    };
  }, [token, BASE_URL]);

  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.overview_title')}</h1>
        <p>{t('studio.overview_desc')}</p>
      </div>

      <div className="studio-kpi-grid" aria-label="Studio KPIs">
        <div className="studio-kpi-card">
          <span className="studio-kpi-label">{t('studio.kpi_pending')}</span>
          <span className="studio-kpi-value orange" data-testid="kpi-pending">
            {kpis.pendingApprovals}
          </span>
          <span className="studio-kpi-sub">{t('studio.kpi_pending_sub')}</span>
        </div>

        <div className="studio-kpi-card">
          <span className="studio-kpi-label">{t('studio.kpi_events')}</span>
          <span className="studio-kpi-value blue" data-testid="kpi-events">
            {kpis.upcomingEvents}
          </span>
          <span className="studio-kpi-sub">{t('studio.kpi_events_sub')}</span>
        </div>

        <div className="studio-kpi-card">
          <span className="studio-kpi-label">{t('studio.kpi_worship')}</span>
          <span className="studio-kpi-value green" data-testid="kpi-worship">
            {kpis.worshipVolunteers}
          </span>
          <span className="studio-kpi-sub">{t('studio.kpi_worship_sub')}</span>
        </div>

        <div className="studio-kpi-card">
          <span className="studio-kpi-label">{t('studio.kpi_salvation')}</span>
          <span className="studio-kpi-value gold" data-testid="kpi-salvation">
            {kpis.salvationDecisions}
          </span>
          <span className="studio-kpi-sub">{t('studio.kpi_salvation_sub')}</span>
        </div>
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
        <Link to="/studio/worship/band" className="studio-quick-card">
          <strong>{t('sidebar.worship.band')}</strong>
          <span>Manage worship team members and roles</span>
        </Link>
        <Link to="/studio/songs/create" className="studio-quick-card">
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

export function StudioScanner({ token, BASE_URL }) {
  return <StudioQrScanner token={token} BASE_URL={BASE_URL} />;
}

export function StudioCms({ token, BASE_URL }) {
  return <StudioCmsManager token={token} BASE_URL={BASE_URL} />;
}

export function StudioCrm({ token, BASE_URL }) {
  const { t } = useTranslation();
  return (
    <section>
      <div className="studio-page-header">
        <h1>{t('studio.crm_title')}</h1>
        <p>{t('studio.crm_desc')}</p>
      </div>
      <div className="studio-crm-grid">
        <div className="studio-card">
          <SalvationList token={token} BASE_URL={BASE_URL} />
        </div>
        <div className="studio-card">
          <StudioPushComposer token={token} BASE_URL={BASE_URL} />
        </div>
      </div>
    </section>
  );
}
