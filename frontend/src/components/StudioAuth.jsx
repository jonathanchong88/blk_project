import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { supabase } from '../supabase';
import { STUDIO_ROLES } from './ProtectedRoute';
import './Auth.css';

function StudioAuth({ setToken, BASE_URL, initialMode = 'login' }) {
  const { t } = useTranslation();
  const [isLoginView, setIsLoginView] = useState(initialMode !== 'signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState('worship_leader');
  const [showPassword, setShowPassword] = useState(false);
  const [emailStatus, setEmailStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'taken'
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname?.startsWith('/studio')
    ? location.state.from.pathname
    : '/studio/overview';

  useEffect(() => {
    setIsLoginView(initialMode !== 'signup');
    setBanner(null);
    setEmailStatus('idle');
  }, [initialMode]);

  const checkEmailExists = async (emailToCheck) => {
    if (isLoginView || !emailToCheck) return;
    const trimmed = emailToCheck.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailStatus('idle');
      return;
    }

    setEmailStatus('checking');
    try {
      const response = await fetch(`${BASE_URL}/api/auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      if (response.ok) {
        const data = await response.json();
        setEmailStatus(data.exists ? 'taken' : 'available');
      } else {
        setEmailStatus('idle');
      }
    } catch {
      setEmailStatus('idle');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (!isLoginView && emailStatus === 'taken') {
      setBanner({ type: 'error', text: t('auth.email_exists_alert') });
      return;
    }

    setLoading(true);
    try {
      if (isLoginView) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        if (data?.session) {
          const tempToken = data.session.access_token;
          const profileRes = await fetch(`${BASE_URL}/api/profile`, {
            headers: { Authorization: `Bearer ${tempToken}` },
          });

          if (!profileRes.ok) {
            await supabase.auth.signOut();
            setBanner({ type: 'error', text: t('studio_auth.role_denied') });
            setLoading(false);
            return;
          }

          const profileData = await profileRes.json();
          if (profileData.is_active === false) {
            await supabase.auth.signOut();
            setBanner({ type: 'warning', text: t('auth.account_under_review') });
            setLoading(false);
            return;
          }

          if (!STUDIO_ROLES.includes(profileData.role)) {
            await supabase.auth.signOut();
            setBanner({ type: 'error', text: t('studio_auth.role_denied') });
            setLoading(false);
            return;
          }

          setToken(tempToken);
          localStorage.setItem('token', tempToken);
          navigate(from, { replace: true });
        }
      } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
          setBanner({ type: 'error', text: t('auth.invalid_email') });
          setLoading(false);
          return;
        }

        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              username: username.trim(),
              requested_role: requestedRole,
            },
          },
        });
        if (error) throw error;

        setBanner({ type: 'success', text: t('auth.signup_success') });
        setPassword('');
        setEmailStatus('idle');
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || t('auth.forgot_password_error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="studio-auth-form-inner">
      <div style={{ marginBottom: '18px' }}>
        <h2 className="ps-auth-card-title">
          {isLoginView ? t('studio_auth.login_title') : t('studio_auth.signup_title')}
        </h2>
        <p className="ps-auth-card-sub" style={{ marginTop: '6px' }}>
          {isLoginView ? t('studio_auth.login_subtitle') : t('studio_auth.signup_subtitle')}
        </p>
      </div>

      {banner && (
        <div
          className={`ps-auth-banner ${banner.type}`}
          role={banner.type === 'error' ? 'alert' : 'status'}
          style={{ marginBottom: '14px' }}
        >
          {banner.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-auth-form">
        {!isLoginView && (
          <div className="ps-auth-field">
            <label htmlFor="studio-username">{t('auth.username_label', 'Full Name / Username')}</label>
            <input
              id="studio-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('auth.username_placeholder', 'Your name')}
              required
            />
          </div>
        )}

        <div className="ps-auth-field">
          <div className="ps-auth-label-row">
            <label htmlFor="studio-email">{t('studio_auth.leader_email')}</label>
            {!isLoginView && emailStatus === 'checking' && (
              <span className="ps-auth-email-pill checking">{t('auth.email_checking')}</span>
            )}
            {!isLoginView && emailStatus === 'available' && (
              <span className="ps-auth-email-pill available" data-testid="studio-email-available">
                {t('studio_auth.email_available')}
              </span>
            )}
            {!isLoginView && emailStatus === 'taken' && (
              <span className="ps-auth-email-pill taken" role="alert">
                {t('auth.email_taken')}
              </span>
            )}
          </div>
          <input
            id="studio-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailStatus !== 'idle') setEmailStatus('idle');
            }}
            onBlur={() => checkEmailExists(email)}
            placeholder="leader@powerstation.my"
            required
          />
        </div>

        <div className="ps-auth-field">
          <div className="ps-auth-label-row">
            <label htmlFor="studio-password">{t('auth.password_label', 'Password')}</label>
            {isLoginView && (
              <Link to="/studio/forgot-password" className="ps-auth-forgot-link">
                {t('auth.forgot_password_link', 'Forgot Password?')}
              </Link>
            )}
          </div>
          <div className="ps-auth-password-wrap">
            <input
              id="studio-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              className="ps-auth-show-btn"
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? t('auth.hide_password') : t('auth.show_password')}
            </button>
          </div>
        </div>

        {!isLoginView && (
          <>
            <div className="ps-auth-field">
              <label htmlFor="studio-requested-role">{t('studio_auth.requested_role')}</label>
              <select
                id="studio-requested-role"
                className="studio-auth-select"
                value={requestedRole}
                onChange={(e) => setRequestedRole(e.target.value)}
              >
                <option value="worship_leader">{t('studio_auth.role_worship_leader')}</option>
                <option value="editor">{t('studio_auth.role_editor')}</option>
                <option value="admin">{t('studio_auth.role_admin')}</option>
                <option value="usher">{t('studio_auth.role_usher')}</option>
              </select>
            </div>

            <div className="ps-auth-callout">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{t('studio_auth.pending_banner')}</span>
            </div>
          </>
        )}

        <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
          {loading
            ? t('auth.loading', 'Please wait...')
            : isLoginView
              ? t('studio_auth.sign_in_cta')
              : t('studio_auth.signup_cta')}
        </button>
      </form>

      <div className="studio-auth-switch-row">
        {isLoginView ? (
          <Link to="/studio/signup" className="studio-auth-switch-link">
            {t('studio_auth.switch_to_signup')}
          </Link>
        ) : (
          <Link to="/studio/login" className="studio-auth-switch-link">
            {t('studio_auth.switch_to_login')}
          </Link>
        )}
      </div>
    </div>
  );
}

export default StudioAuth;
