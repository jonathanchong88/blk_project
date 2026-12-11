import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import TopBar from './TopBar';
import BottomTabBar from './BottomTabBar';
import PendingApproval from './PendingApproval';

function ClientShell({ token, logout, userRole, isApproved }) {
  const { t } = useTranslation();
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return (
    <div className="client-shell-backdrop">
      <div className="client-shell">
        <TopBar
          token={token}
          logout={logout}
          userRole={userRole}
          isApproved={isApproved}
        />
        {isOffline && (
          <div className="ps-offline-banner" role="status" data-testid="offline-banner">
            <WifiOff size={14} aria-hidden="true" />
            <span>{t('pwa.offline_banner')}</span>
          </div>
        )}
        <main className="client-main">
          {token && !isApproved ? (
            <PendingApproval logout={logout} />
          ) : (
            <Outlet />
          )}
        </main>
        <BottomTabBar />
      </div>
    </div>
  );
}

export default ClientShell;
