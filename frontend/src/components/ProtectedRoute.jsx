import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const STUDIO_ROLES = ['admin', 'editor', 'developer'];

function ProtectedRoute({
  token,
  children,
  allowedRoles = null,
  userRole = null,
  isApproved = true,
  profileLoading = false,
  unauthorizedRedirect = '/',
  unauthenticatedRedirect = null,
}) {
  const location = useLocation();
  const { t } = useTranslation();

  if (!token) {
    if (allowedRoles) {
      return (
        <Navigate
          to={unauthenticatedRedirect || unauthorizedRedirect}
          state={{ from: location }}
          replace
        />
      );
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles) {
    if (profileLoading) {
      return (
        <div className="studio-loading-screen" role="status">
          {t('studio.loading')}
        </div>
      );
    }

    if (!isApproved || !allowedRoles.includes(userRole)) {
      return <Navigate to={unauthorizedRedirect} replace />;
    }
  }

  return children;
}

export default ProtectedRoute;
