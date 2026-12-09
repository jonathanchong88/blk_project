import React from 'react';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react';
import './Auth.css';

function PendingApproval({ logout }) {
  const { t } = useTranslation();

  return (
    <div className="ps-auth-shell" style={{ minHeight: 'auto', margin: '16px auto' }}>
      <section className="ps-auth-card ps-auth-card-center">
        <div className="ps-auth-icon-badge" aria-hidden="true">
          <Clock size={26} />
        </div>
        <h1 className="ps-auth-card-title">{t('auth.pending_title')}</h1>
        <p className="ps-auth-card-sub">{t('auth.pending_body')}</p>

        <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
          <button
            type="button"
            className="ps-auth-submit-btn"
            onClick={() => window.location.reload()}
          >
            {t('auth.pending_check_again')}
          </button>
          <button type="button" className="ps-auth-secondary-btn" onClick={logout}>
            {t('auth.pending_sign_out')}
          </button>
        </div>
      </section>
    </div>
  );
}

export default PendingApproval;
