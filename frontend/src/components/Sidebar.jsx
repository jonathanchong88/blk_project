import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Music,
  QrCode,
  FileText,
  HeartHandshake,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

const STUDIO_NAV_ITEMS = [
  { to: '/studio/overview', labelKey: 'studio.overview', icon: LayoutDashboard },
  { to: '/studio/worship', labelKey: 'studio.worship', icon: Music },
  { to: '/studio/scanner', labelKey: 'studio.scanner', icon: QrCode },
  { to: '/studio/cms', labelKey: 'studio.cms', icon: FileText },
  { to: '/studio/crm', labelKey: 'studio.crm', icon: HeartHandshake },
  { to: '/studio/welcome', labelKey: 'studio.welcome', icon: Sparkles },
];

function Sidebar({ userRole, isOpen = false, onClose = () => {} }) {
  const { t } = useTranslation();

  return (
    <>
      {isOpen && (
        <div
          className="studio-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`studio-sidebar ${isOpen ? 'open' : ''}`}
        aria-label="Admin Studio sidebar"
      >
        <div className="studio-sidebar-header">
          <span className="ps-brand-mark" aria-hidden="true">活</span>
          <div>
            <h2 className="studio-sidebar-brand">Power Station</h2>
            <div className="studio-sidebar-sub">{t('studio.brand_subtitle')}</div>
          </div>
        </div>

        <span className="studio-role-badge">
          ROLE: {(userRole || 'admin').toUpperCase()}
        </span>

        <nav className="studio-nav" aria-label="Studio navigation">
          {STUDIO_NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) => `studio-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="studio-client-switch" onClick={onClose}>
          <ExternalLink size={14} aria-hidden="true" />
          <span>{t('studio.open_client')}</span>
        </Link>
      </aside>
    </>
  );
}

export default Sidebar;
