import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MailCheck } from 'lucide-react';
import './Auth.css';

function VerifyEmail({ BASE_URL }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(`${BASE_URL}/api/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setMessage(t('auth.verify_success'));
        setTimeout(() => navigate('/login'), 2000);
      } else {
        setError(data.message || t('auth.forgot_password_error'));
      }
    } catch {
      setError(t('auth.forgot_password_error'));
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <section className="ps-auth-card ps-auth-card-center">
        <div className="ps-auth-icon-badge" aria-hidden="true">
          <MailCheck size={24} />
        </div>
        <h1 className="ps-auth-card-title">{t('auth.verify_title')}</h1>
        <p className="ps-auth-card-sub">{t('auth.verify_no_email')}</p>
        <Link to="/login" className="ps-auth-submit-btn" style={{ textDecoration: 'none' }}>
          {t('auth.back_to_login')}
        </Link>
      </section>
    );
  }

  return (
    <section className="ps-auth-card">
      <div className="ps-auth-card-center">
        <div className="ps-auth-icon-badge" aria-hidden="true">
          <MailCheck size={24} />
        </div>
        <h1 className="ps-auth-card-title">{t('auth.verify_title')}</h1>
        <p className="ps-auth-card-sub" style={{ marginTop: '6px' }}>
          {t('auth.verify_subtitle', { email })}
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
          <label htmlFor="verify-code">{t('auth.verify_code_label')}</label>
          <input
            id="verify-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={4}
            placeholder="1234"
            required
            style={{ textAlign: 'center', letterSpacing: '6px', fontSize: '18px', fontWeight: 700 }}
          />
        </div>
        <button type="submit" className="ps-auth-submit-btn" disabled={loading}>
          {loading ? t('auth.verify_verifying') : t('auth.verify_btn')}
        </button>
      </form>
    </section>
  );
}

export default VerifyEmail;
