import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { supabase } from '../supabase';
import './Auth.css';

function ResetPassword() {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState({ next: false, confirm: false });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      const code = searchParams.get('code');

      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr) {
          console.error('Error exchanging code for session:', exchangeErr);
          setError(t('auth.reset_no_session'));
        }
      }
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setError('');
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [t]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t('profile.password_mismatch'));
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setError(t('auth.reset_no_session'));
        setLoading(false);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;

      setMessage(t('auth.reset_success'));
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      setError(err?.message || t('profile.password_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ps-auth-card">
      <div className="ps-auth-card-center">
        <div className="ps-auth-icon-badge" aria-hidden="true">
          <Lock size={24} />
        </div>
        <h1 className="ps-auth-card-title">{t('auth.reset_title')}</h1>
        <p className="ps-auth-card-sub" style={{ marginTop: '6px' }}>
          {t('auth.reset_subtitle')}
        </p>
      </div>

      {message && (
        <div className="ps-auth-banner success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="ps-auth-banner error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-auth-form">
        <div className="ps-auth-field">
          <label htmlFor="reset-password">{t('profile.new_password')}</label>
          <div className="ps-auth-password-wrap">
            <input
              id="reset-password"
              type={showPasswords.next ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="ps-auth-show-btn"
              onClick={() => setShowPasswords({ ...showPasswords, next: !showPasswords.next })}
            >
              {showPasswords.next ? t('auth.hide_password') : t('auth.show_password')}
            </button>
          </div>
        </div>

        <div className="ps-auth-field">
          <label htmlFor="reset-confirm">{t('profile.confirm_password')}</label>
          <div className="ps-auth-password-wrap">
            <input
              id="reset-confirm"
              type={showPasswords.confirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="ps-auth-show-btn"
              onClick={() =>
                setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })
              }
            >
              {showPasswords.confirm ? t('auth.hide_password') : t('auth.show_password')}
            </button>
          </div>
        </div>

        <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
          {loading ? t('profile.updating_password') : t('auth.reset_btn')}
        </button>
      </form>

      <Link to="/login" className="ps-auth-secondary-btn">
        {t('auth.back_to_login')}
      </Link>
    </section>
  );
}

export default ResetPassword;
