import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock } from 'lucide-react';

function ChangePassword({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState({ current: false, next: false, confirm: false });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError(t('profile.password_mismatch'));
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(`${BASE_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(t('profile.password_success'));
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(data.message || t('profile.password_error'));
      }
    } catch {
      setError(t('profile.password_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ps-profile-card">
      <h2 className="ps-profile-section-title">
        <Lock size={17} aria-hidden="true" />
        <span>{t('profile.change_password_title')}</span>
      </h2>
      {message && (
        <div className="ps-profile-alert success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="ps-profile-alert error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="ps-profile-form">
        <div className="form-group">
          <label>{t('profile.current_password')}</label>
          <div className="password-input-wrapper">
            <input
              type={showPasswords.current ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
              tabIndex="-1"
            >
              {showPasswords.current ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <div className="form-group">
          <label>{t('profile.new_password')}</label>
          <div className="password-input-wrapper">
            <input
              type={showPasswords.next ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPasswords({ ...showPasswords, next: !showPasswords.next })}
              tabIndex="-1"
            >
              {showPasswords.next ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <div className="form-group">
          <label>{t('profile.confirm_password')}</label>
          <div className="password-input-wrapper">
            <input
              type={showPasswords.confirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
              tabIndex="-1"
            >
              {showPasswords.confirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={loading} className="ps-profile-primary-btn">
          {loading ? t('profile.updating_password') : t('profile.change_password_title')}
        </button>
      </form>
    </div>
  );
}

export default ChangePassword;
