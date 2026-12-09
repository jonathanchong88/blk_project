import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Flame } from 'lucide-react';
import { supabase } from '../supabase';
import './Auth.css';

function Auth({ setToken, BASE_URL, initialMode = 'login' }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoginView, setIsLoginView] = useState(initialMode !== 'signup');
  const [emailStatus, setEmailStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'taken'
  const [banner, setBanner] = useState(null); // { type: 'error' | 'success' | 'warning', text: string }
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  useEffect(() => {
    setIsLoginView(initialMode !== 'signup');
    setBanner(null);
    setEmailStatus('idle');
  }, [initialMode]);

  const switchMode = (nextIsLogin) => {
    setIsLoginView(nextIsLogin);
    setBanner(null);
    setEmailStatus('idle');
    navigate(nextIsLogin ? '/login' : '/signup', { replace: true });
  };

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
    } catch (error) {
      console.error('Error checking email:', error);
      setEmailStatus('idle');
    }
  };

  const handleEmailChange = (e) => {
    const newEmail = e.target.value;
    setEmail(newEmail);
    if (emailStatus !== 'idle') setEmailStatus('idle');
    if (banner?.type === 'error') setBanner(null);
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

          try {
            const profileRes = await fetch(`${BASE_URL}/api/profile`, {
              headers: { Authorization: `Bearer ${tempToken}` },
            });

            if (profileRes.ok) {
              const profileData = await profileRes.json();
              if (profileData.is_active === false) {
                await supabase.auth.signOut();
                setBanner({ type: 'warning', text: t('auth.account_under_review') });
                setLoading(false);
                return;
              }
            }
          } catch (err) {
            console.error('Error checking account status:', err);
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
            data: { username: username.trim() },
          },
        });

        if (error) throw error;

        setBanner({ type: 'success', text: t('auth.signup_success') });
        setIsLoginView(true);
        setPassword('');
        setEmailStatus('idle');
      }
    } catch (error) {
      setBanner({ type: 'error', text: error?.message || t('auth.forgot_password_error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ps-auth-stack">
      {/* Dark Charcoal-to-Orange Hero Card */}
      <section className="ps-auth-hero">
        <div className="ps-auth-brand-badge">
          <Flame size={15} aria-hidden="true" />
          <span>{t('auth.hero_brand')}</span>
        </div>
        <h1 className="ps-auth-hero-title">
          {isLoginView ? t('auth.welcome_back', 'Welcome Back') : t('auth.join_us', 'Join Us Today')}
        </h1>
        <p className="ps-auth-hero-sub">
          {isLoginView ? t('auth.hero_sub_login') : t('auth.hero_sub_signup')}
        </p>
      </section>

      {/* Main Elevated Auth Card */}
      <section className="ps-auth-card">
        <div className="ps-auth-segmented" role="tablist" aria-label="Auth mode">
          <button
            type="button"
            role="tab"
            aria-selected={isLoginView}
            className={`ps-auth-seg-btn ${isLoginView ? 'active' : ''}`}
            onClick={() => switchMode(true)}
          >
            {t('auth.tab_login')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLoginView}
            className={`ps-auth-seg-btn ${!isLoginView ? 'active' : ''}`}
            onClick={() => switchMode(false)}
          >
            {t('auth.tab_signup')}
          </button>
        </div>

        {banner && (
          <div
            className={`ps-auth-banner ${banner.type}`}
            role={banner.type === 'error' ? 'alert' : 'status'}
          >
            {banner.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="ps-auth-form">
          {!isLoginView && (
            <div className="ps-auth-field">
              <label htmlFor="auth-username">{t('auth.username_label', 'Full Name / Username')}</label>
              <input
                id="auth-username"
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
              <label htmlFor="auth-email">{t('auth.email_label', 'Email')}</label>
              {!isLoginView && emailStatus === 'checking' && (
                <span className="ps-auth-email-pill checking">{t('auth.email_checking')}</span>
              )}
              {!isLoginView && emailStatus === 'available' && (
                <span className="ps-auth-email-pill available" data-testid="email-available-badge">
                  {t('auth.email_available')}
                </span>
              )}
              {!isLoginView && emailStatus === 'taken' && (
                <span className="ps-auth-email-pill taken" role="alert">
                  {t('auth.email_taken')}
                </span>
              )}
            </div>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={handleEmailChange}
              onBlur={() => checkEmailExists(email)}
              placeholder="name@example.com"
              required
            />
          </div>

          <div className="ps-auth-field">
            <div className="ps-auth-label-row">
              <label htmlFor="auth-password">{t('auth.password_label', 'Password')}</label>
              {isLoginView && (
                <Link to="/forgot-password" className="ps-auth-forgot-link">
                  {t('auth.forgot_password_link', 'Forgot Password?')}
                </Link>
              )}
            </div>
            <div className="ps-auth-password-wrap">
              <input
                id="auth-password"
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
            <div className="ps-auth-callout">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>{t('auth.leader_approval_note')}</span>
            </div>
          )}

          <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
            {loading
              ? t('auth.loading', 'Please wait...')
              : isLoginView
                ? t('auth.login', 'Log In')
                : t('auth.signup', 'Sign Up')}
          </button>
        </form>

        <div className="ps-auth-guest-wrap">
          <Link to="/events" className="ps-auth-guest-link">
            {t('auth.continue_guest')}
          </Link>
        </div>
      </section>
    </div>
  );
}

export default Auth;
