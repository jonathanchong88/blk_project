import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import { supabase } from '../supabase';
import './Auth.css';

function StudioForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [dispatched, setDispatched] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setDispatched(false);

    try {
      const frontendUrl = import.meta.env.VITE_FRONTEND_URL || window.location.origin;
      const redirectToUrl = `${frontendUrl}/reset-password`;

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectToUrl,
      });

      if (resetError) throw resetError;
      setDispatched(true);
    } catch (err) {
      setError(err?.message || t('auth.forgot_password_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="studio-auth-form-inner">
      <div style={{ marginBottom: '18px' }}>
        <div className="ps-auth-icon-badge" style={{ margin: '0 0 12px' }} aria-hidden="true">
          <KeyRound size={22} />
        </div>
        <h2 className="ps-auth-card-title">{t('studio_auth.forgot_title')}</h2>
        <p className="ps-auth-card-sub" style={{ marginTop: '6px' }}>
          {t('studio_auth.forgot_subtitle')}
        </p>
      </div>

      {dispatched && (
        <div
          className="ps-auth-banner success"
          role="status"
          data-testid="studio-forgot-dispatched"
          style={{ marginBottom: '14px' }}
        >
          {t('studio_auth.forgot_dispatched')}
        </div>
      )}

      {error && (
        <div className="ps-auth-banner error" role="alert" style={{ marginBottom: '14px' }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-auth-form">
        <div className="ps-auth-field">
          <label htmlFor="studio-forgot-email">{t('studio_auth.leader_email')}</label>
          <input
            id="studio-forgot-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="leader@powerstation.my"
            required
          />
        </div>

        <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
          {loading ? t('auth.sending') : t('auth.send_reset_link')}
        </button>
      </form>

      <div className="studio-auth-switch-row">
        <Link to="/studio/login" className="studio-auth-switch-link">
          {t('studio_auth.back_to_studio_login')}
        </Link>
      </div>
    </div>
  );
}

export default StudioForgotPassword;
