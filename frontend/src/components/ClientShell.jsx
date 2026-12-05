import React from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from './TopBar';
import BottomTabBar from './BottomTabBar';
import PendingApproval from './PendingApproval';

function ClientShell({ token, logout, userRole, isApproved }) {
  return (
    <div className="client-shell-backdrop">
      <div className="client-shell">
        <TopBar
          token={token}
          logout={logout}
          userRole={userRole}
          isApproved={isApproved}
        />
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
