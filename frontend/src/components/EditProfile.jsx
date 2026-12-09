import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Camera } from 'lucide-react';
import ChangePassword from './ChangePassword';

function EditProfile({ token, BASE_URL, currentUserRole }) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState({
    name: '',
    age: '',
    address: '',
    phone: '',
    avatar_url: '',
    role: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [roles, setRoles] = useState([]);
  const { id: userId } = useParams();
  const navigate = useNavigate();
  const canEditRole = ['developer', 'admin'].includes(currentUserRole);

  const endpoint = userId ? `${BASE_URL}/api/users/${userId}` : `${BASE_URL}/api/profile`;
  const backTarget = userId ? '/studio/overview' : '/profile';

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setProfile((prev) => ({ ...prev, ...data }));
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [token, BASE_URL, endpoint]);

  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/roles`);
        if (response.ok) {
          const data = await response.json();
          setRoles(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error('Error fetching roles:', error);
      }
    };
    fetchRoles();
  }, [BASE_URL]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setStatusMsg({ type: '', text: '' });
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ image: reader.result, filename: file.name, folder: 'profile' }),
        });
        if (response.ok) {
          const data = await response.json();
          setProfile((prev) => ({ ...prev, avatar_url: data.url }));
        } else {
          setStatusMsg({ type: 'error', text: t('profile.upload_error') });
        }
      } catch (error) {
        console.error(error);
        setStatusMsg({ type: 'error', text: t('profile.upload_error') });
      } finally {
        setUploading(false);
      }
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(profile),
      });
      if (response.ok) {
        setStatusMsg({ type: 'success', text: t('profile.update_success') });
        navigate(backTarget);
      } else {
        setStatusMsg({ type: 'error', text: t('profile.update_error') });
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      setStatusMsg({ type: 'error', text: t('profile.update_error') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="ps-profile-page">
        <div className="ps-profile-card">{t('profile.loading')}</div>
      </div>
    );
  }

  return (
    <div className="ps-profile-page">
      <div className="ps-profile-card">
        <div className="ps-profile-edit-header">
          <button
            type="button"
            className="ps-profile-back-btn"
            onClick={() => navigate(backTarget)}
            aria-label={t('profile.back_to_profile')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <h1 className="ps-profile-name">{t('profile.edit_title')}</h1>
        </div>

        <div className="ps-profile-edit-avatar">
          <input
            type="file"
            id="avatar-input"
            onChange={handleAvatarUpload}
            style={{ display: 'none' }}
            accept="image/*"
          />
          <div
            className="ps-profile-avatar-wrap large"
            onClick={() => document.getElementById('avatar-input')?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                document.getElementById('avatar-input')?.click();
              }
            }}
          >
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.name || 'Profile'} className="ps-profile-avatar-img" />
            ) : (
              <div className="ps-profile-avatar-fallback">
                {profile.name ? profile.name.charAt(0).toUpperCase() : 'U'}
              </div>
            )}
            <span className="ps-profile-avatar-badge">
              <Camera size={14} aria-hidden="true" />
            </span>
          </div>
          <span className="ps-profile-muted">
            {uploading ? t('profile.uploading') : t('profile.change_photo')}
          </span>
        </div>

        {statusMsg.text && (
          <div className={`ps-profile-alert ${statusMsg.type}`} role="alert">
            {statusMsg.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="ps-profile-form">
          <div className="form-group">
            <label>{t('profile.name')}</label>
            <input
              type="text"
              value={profile.name || ''}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder={t('profile.name')}
            />
          </div>
          <div className="form-group">
            <label>{t('profile.age')}</label>
            <input
              type="number"
              value={profile.age || ''}
              onChange={(e) => setProfile({ ...profile, age: e.target.value })}
              placeholder={t('profile.age')}
            />
          </div>
          <div className="form-group">
            <label>{t('profile.address')}</label>
            <input
              type="text"
              value={profile.address || ''}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              placeholder={t('profile.address')}
            />
          </div>
          <div className="form-group">
            <label>{t('profile.phone')}</label>
            <input
              type="tel"
              value={profile.phone || ''}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              placeholder={t('profile.phone')}
            />
          </div>
          <div className="form-group">
            <label>{t('profile.role')}</label>
            <select
              value={profile.role || ''}
              onChange={(e) => setProfile({ ...profile, role: e.target.value })}
              disabled={!canEditRole}
              aria-label={t('profile.role')}
            >
              <option value="" disabled>
                {t('profile.select_role')}
              </option>
              {roles.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.name.charAt(0).toUpperCase() + role.name.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="ps-profile-form-actions">
            <button
              type="button"
              className="ps-profile-outline-btn"
              onClick={() => navigate(backTarget)}
            >
              {t('profile.cancel')}
            </button>
            <button type="submit" className="ps-profile-primary-btn" disabled={saving}>
              {saving ? t('profile.saving') : t('profile.save_changes')}
            </button>
          </div>
        </form>
      </div>

      {!userId && <ChangePassword token={token} BASE_URL={BASE_URL} />}
    </div>
  );
}

export default EditProfile;
