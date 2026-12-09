import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import { supabase } from '../supabase';
import './Auth.css';

function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSent(false);

    try {
      const frontendUrl = import.meta.env.VITE_FRONTEND_URL || window.location.origin;
      const redirectToUrl = `${frontendUrl}/reset-password`;

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectToUrl,
      });

      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(err?.message || t('auth.forgot_password_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ps-auth-card">
      <div className="ps-auth-card-center">
        <div className="ps-auth-icon-badge" aria-hidden="true">
          <KeyRound size={24} />
        </div>
        <h1 className="ps-auth-card-title">{t('auth.forgot_badge_title')}</h1>
        <p className="ps-auth-card-sub" style={{ marginTop: '6px' }}>
          {t('auth.forgot_password_instructions')}
        </p>
      </div>

      {sent && (
        <div className="ps-auth-banner success" role="status" data-testid="forgot-sent-banner">
          {t('auth.forgot_sent_banner')}
        </div>
      )}
      {error && (
        <div className="ps-auth-banner error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-auth-form">
        <div className="ps-auth-field">
          <label htmlFor="forgot-email">{t('auth.email_label', 'Email')}</label>
          <input
            id="forgot-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
        </div>

        <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
          {loading ? t('auth.sending') : t('auth.send_reset_link')}
        </button>
      </form>

      <Link to="/login" className="ps-auth-secondary-btn">
        {t('auth.back_to_login')}
      </Link>
    </section>
  );
}

export default ForgotPassword;
