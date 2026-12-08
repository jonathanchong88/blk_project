import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, BellRing, LayoutDashboard, LogIn, LogOut, User } from 'lucide-react';
import { STUDIO_ROLES } from './ProtectedRoute';
import { usePushNotifications } from '../hooks/usePushNotifications';

const BASE_URL = import.meta.env.VITE_API_URL || '';

function TopBar({ token, logout, userRole, isApproved = true }) {
  const { t, i18n } = useTranslation();
  const isZh = (i18n.language || 'en').startsWith('zh');
  const canAccessStudio = Boolean(token && isApproved && STUDIO_ROLES.includes(userRole));
  const { isSubscribed, pushStatus, pushError, subscribeToPush } = usePushNotifications();
  const [showPushNotice, setShowPushNotice] = useState(false);

  const toggleLanguage = () => {
    i18n.changeLanguage(isZh ? 'en' : 'zh');
  };

  const handleBellClick = async () => {
    setShowPushNotice(true);
    await subscribeToPush(token, BASE_URL);
  };

  const getNoticeMessage = () => {
    if (pushStatus === 'loading') return t('push.bell.loading');
    if (pushStatus === 'subscribed' || isSubscribed) return t('push.bell.subscribed');
    if (pushStatus === 'ios_a2hs') return t('push.bell.ios_a2hs');
    if (pushStatus === 'denied') return t('push.bell.denied');
    if (pushStatus === 'login_required') return t('push.bell.login_required');
    if (pushStatus === 'unsupported') return t('push.bell.unsupported');
    if (pushStatus === 'error') return pushError || t('push.bell.error');
    return t('push.bell.prompt');
  };

  return (
    <>
      <header className="client-topbar">
        <Link to="/" className="client-brand">
          <span className="ps-brand-mark" aria-hidden="true">活</span>
          <span className="client-brand-text">
            <span className="client-brand-title">{t('topbar.brand_title')}</span>
            <span className="client-brand-subtitle">{t('topbar.brand_subtitle')}</span>
          </span>
        </Link>

        <div className="client-topbar-actions">
          <button
            type="button"
            className="ps-lang-toggle"
            onClick={toggleLanguage}
            aria-label="Toggle language"
          >
            {isZh ? 'EN' : '中文'}
          </button>

          <button
            type="button"
            className={`client-icon-action ps-bell-btn${isSubscribed ? ' subscribed' : ''}`}
            onClick={handleBellClick}
            aria-label={t('push.bell.aria')}
            title={t('push.bell.aria')}
          >
            {isSubscribed ? (
              <BellRing size={14} aria-hidden="true" />
            ) : (
              <Bell size={14} aria-hidden="true" />
            )}
          </button>

          {canAccessStudio && (
            <Link to="/studio/overview" className="client-studio-pill">
              <LayoutDashboard size={12} aria-hidden="true" />
              <span>{t('topbar.studio')}</span>
            </Link>
          )}

          {token ? (
            <>
              <NavLink
                to="/profile"
                className="client-icon-action"
                aria-label={t('topbar.profile')}
                title={t('topbar.profile')}
              >
                <User size={14} aria-hidden="true" />
              </NavLink>
              <button
                type="button"
                onClick={logout}
                className="client-icon-action logout"
                aria-label={t('topbar.logout')}
                title={t('topbar.logout')}
              >
                <LogOut size={14} aria-hidden="true" />
              </button>
            </>
          ) : (
            <NavLink to="/login" className="client-icon-action">
              <LogIn size={13} aria-hidden="true" />
              <span>{t('topbar.login')}</span>
            </NavLink>
          )}
        </div>
      </header>

      {showPushNotice && (
        <div className="ps-bell-banner" role="status" data-testid="push-bell-banner">
          <span>{getNoticeMessage()}</span>
          <button
            type="button"
            className="ps-bell-banner-close"
            onClick={() => setShowPushNotice(false)}
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}

export default TopBar;
