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
  const [refreshTick, setRefreshTick] = useState(0);
  const [usersList, setUsersList] = useState([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteMessage, setInviteMessage] = useState('');
  const [analyticsRange, setAnalyticsRange] = useState('30d');
  const [analytics, setAnalytics] = useState({
    events_trend: [],
    crm_pipeline: { new: 0, contacted: 0, connected: 0, total: 0 },
    push_subscribers: 0,
  });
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

      setUsersList(users);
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
  }, [token, BASE_URL, refreshTick]);

  useEffect(() => {
    let active = true;
    if (!token) return;

    fetch(`${BASE_URL}/api/studio/analytics?range=${analyticsRange}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAnalytics({
          events_trend: Array.isArray(data.events_trend) ? data.events_trend : [],
          crm_pipeline: data.crm_pipeline || { new: 0, contacted: 0, connected: 0, total: 0 },
          push_subscribers: Number(data.push_subscribers) || 0,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [token, BASE_URL, analyticsRange, refreshTick]);

  const handleInviteLeader = async (e) => {
    e.preventDefault();
    if (!inviteUserId) return;
    setInviteSaving(true);
    setInviteMessage('');
    try {
      const res = await fetch(`${BASE_URL}/api/users/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_id: inviteUserId,
          is_active: true,
          role: inviteRole,
        }),
      });
      if (res.ok) {
        setInviteMessage(t('overview.invite_success'));
        setRefreshTick((n) => n + 1);
        setTimeout(() => {
          setShowInviteModal(false);
          setInviteMessage('');
          setInviteUserId('');
        }, 600);
      } else {
        setInviteMessage(t('overview.invite_error'));
      }
    } catch {
      setInviteMessage(t('overview.invite_error'));
    } finally {
      setInviteSaving(false);
    }
  };

  return (
    <section>
      <div className="studio-scanner-header">
        <div className="studio-page-header" style={{ marginBottom: 0 }}>
          <h1>{t('studio.overview_title')}</h1>
          <p>{t('studio.overview_desc')}</p>
        </div>
        <button
          type="button"
          className="ps-rsvp-btn"
          onClick={() => {
            setInviteMessage('');
            setShowInviteModal(true);
          }}
        >
          + {t('overview.invite_leader')}
        </button>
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

      <div className="studio-card" style={{ marginBottom: '20px' }} aria-label={t('analytics.title')}>
        <div className="studio-analytics-header">
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700 }}>
              {t('analytics.title')}
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--ps-text-muted)' }}>
              {t('analytics.subtitle')}
            </p>
          </div>
          <div className="studio-analytics-ranges" role="group" aria-label={t('analytics.title')}>
            {[
              { key: '30d', label: t('analytics.range_30d') },
              { key: '90d', label: t('analytics.range_90d') },
              { key: 'all', label: t('analytics.range_all') },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                className={`studio-analytics-range-pill ${analyticsRange === item.key ? 'active' : ''}`}
                onClick={() => setAnalyticsRange(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="studio-analytics-body">
          <div className="studio-analytics-chart-panel">
            <div className="studio-analytics-legend">
              <span>
                <i className="studio-legend-dot rsvp" /> {t('analytics.rsvp_legend')}
              </span>
              <span>
                <i className="studio-legend-dot checkin" /> {t('analytics.checkin_legend')}
              </span>
            </div>

            {analytics.events_trend.length === 0 ? (
              <p className="studio-analytics-empty">{t('analytics.empty_events')}</p>
            ) : (
              <div className="studio-analytics-bars">
                {(() => {
                  const maxVal = Math.max(
                    1,
                    ...analytics.events_trend.map((e) => Math.max(e.rsvp_count, e.checked_in_count))
                  );
                  return analytics.events_trend.map((ev) => {
                    const rsvpPct = Math.round((ev.rsvp_count / maxVal) * 100);
                    const checkinPct = Math.round((ev.checked_in_count / maxVal) * 100);
                    return (
                      <div key={ev.id} className="studio-analytics-bar-row">
                        <div className="studio-analytics-bar-meta">
                          <span className="studio-analytics-bar-title">{ev.title}</span>
                          <span className="studio-analytics-bar-nums">
                            {ev.checked_in_count}/{ev.rsvp_count} ({ev.conversion_pct}%{' '}
                            {t('analytics.conversion_label')})
                          </span>
                        </div>
                        <div className="studio-analytics-bar-tracks">
                          <div
                            className="studio-analytics-bar rsvp"
                            style={{ width: `${rsvpPct}%` }}
                            title={`${t('analytics.rsvp_legend')}: ${ev.rsvp_count}`}
                          />
                          <div
                            className="studio-analytics-bar checkin"
                            style={{ width: `${checkinPct}%` }}
                            title={`${t('analytics.checkin_legend')}: ${ev.checked_in_count}`}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>

          <div className="studio-analytics-summary-panel">
            <h3 className="studio-analytics-subhead">{t('analytics.crm_pipeline')}</h3>
            <div className="studio-analytics-crm-grid">
              <div className="studio-analytics-crm-chip new">
                <span className="studio-analytics-crm-num">{analytics.crm_pipeline.new}</span>
                <span className="studio-analytics-crm-lbl">{t('analytics.crm_new')}</span>
              </div>
              <div className="studio-analytics-crm-chip contacted">
                <span className="studio-analytics-crm-num">{analytics.crm_pipeline.contacted}</span>
                <span className="studio-analytics-crm-lbl">{t('analytics.crm_contacted')}</span>
              </div>
              <div className="studio-analytics-crm-chip connected">
                <span className="studio-analytics-crm-num">{analytics.crm_pipeline.connected}</span>
                <span className="studio-analytics-crm-lbl">{t('analytics.crm_connected')}</span>
              </div>
            </div>

            <div className="studio-analytics-push-box">
              <span className="studio-analytics-push-label">{t('analytics.push_subscribers')}</span>
              <strong className="studio-analytics-push-count" data-testid="analytics-push-count">
                {analytics.push_subscribers}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="studio-card">
        <UserList
          token={token}
          BASE_URL={BASE_URL}
          userRole={userRole}
          currentUserId={currentUserId}
          onUsersChanged={() => setRefreshTick((n) => n + 1)}
        />
      </div>

      {showInviteModal && (
        <div
          className="studio-planner-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t('overview.invite_leader')}
          onClick={() => setShowInviteModal(false)}
        >
          <div className="studio-planner-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('overview.invite_leader')}</h3>
            <form onSubmit={handleInviteLeader}>
              <div className="studio-planner-field" style={{ marginBottom: '12px' }}>
                <span>{t('overview.select_member')}</span>
                <select
                  aria-label={t('overview.select_member')}
                  value={inviteUserId}
                  onChange={(e) => setInviteUserId(e.target.value)}
                  required
                >
                  <option value="">-- {t('overview.select_member')} --</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.name || u.username || u.email} ({u.role || 'member'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="studio-planner-field" style={{ marginBottom: '14px' }}>
                <span>{t('overview.assign_role')}</span>
                <select
                  aria-label={t('overview.assign_role')}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="worship_team">{t('overview.role_worship')}</option>
                  <option value="media_pa">{t('overview.role_media')}</option>
                  <option value="editor">{t('overview.role_editor')}</option>
                  <option value="admin">{t('overview.role_admin')}</option>
                </select>
              </div>
              {inviteMessage && (
                <p style={{ margin: '0 0 10px', fontSize: '12px', fontWeight: 600 }}>
                  {inviteMessage}
                </p>
              )}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="studio-btn-secondary"
                  onClick={() => setShowInviteModal(false)}
                >
                  {t('planner.cancel')}
                </button>
                <button type="submit" className="ps-rsvp-btn" disabled={inviteSaving}>
                  {inviteSaving ? t('planner.saving') : t('overview.confirm_leader')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
