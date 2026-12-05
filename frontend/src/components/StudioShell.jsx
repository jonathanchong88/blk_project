import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';

function StudioShell({ userRole, currentUserName, logout }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isZh = (i18n.language || 'en').startsWith('zh');

  const toggleLanguage = () => {
    i18n.changeLanguage(isZh ? 'en' : 'zh');
  };

  return (
    <div className="studio-shell">
      <Sidebar
        userRole={userRole}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
      <div className="studio-body">
        <header className="studio-topbar">
          <div className="studio-topbar-left">
            <button
              type="button"
              className="studio-mobile-menu-btn"
              onClick={() => setDrawerOpen((open) => !open)}
              aria-label="Toggle studio menu"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <span className="studio-path-label">{location.pathname}</span>
          </div>

          <div className="studio-topbar-right">
            <button
              type="button"
              className="ps-lang-toggle"
              onClick={toggleLanguage}
              aria-label="Toggle language"
            >
              {isZh ? 'EN' : '中文'}
            </button>
            {currentUserName && (
              <span className="studio-user-chip">
                {currentUserName} ({userRole})
              </span>
            )}
            <button
              type="button"
              className="studio-logout-btn"
              onClick={logout}
            >
              {t('topbar.logout')}
            </button>
          </div>
        </header>

        <main className="studio-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default StudioShell;
