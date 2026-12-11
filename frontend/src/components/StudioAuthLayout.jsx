import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Flame, Shield } from 'lucide-react';
import './Auth.css';

function StudioAuthLayout() {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language || 'en').startsWith('zh') ? 'zh' : 'en';

  const toggleLanguage = () => {
    i18n.changeLanguage(currentLang === 'en' ? 'zh' : 'en');
  };

  return (
    <div className="studio-auth-page" data-testid="studio-auth-layout">
      <div className="studio-auth-split">
        {/* Left Dark Brand Panel (#1A1A1A) */}
        <aside className="studio-auth-brand">
          <div>
            <span className="studio-auth-brand-pill">
              <Flame size={14} aria-hidden="true" />
              <span>{t('studio_auth.pill_brand')}</span>
            </span>

            <h1 className="studio-auth-brand-title">{t('studio_auth.brand_heading')}</h1>
            <p className="studio-auth-brand-desc">{t('studio_auth.brand_desc')}</p>

            <ul className="studio-auth-bullets">
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{t('studio_auth.bullet_1')}</span>
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{t('studio_auth.bullet_2')}</span>
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{t('studio_auth.bullet_3')}</span>
              </li>
            </ul>
          </div>

          <div className="studio-auth-brand-footer">
            <Link to="/" className="studio-auth-client-btn">
              {t('studio_auth.open_client')}
            </Link>
          </div>
        </aside>

        {/* Right White Form Panel */}
        <main className="studio-auth-form-panel">
          <div className="studio-auth-panel-top">
            <span className="studio-auth-role-pill">
              <Shield size={13} aria-hidden="true" />
              <span>{t('studio_auth.role_gated_pill')}</span>
            </span>
            <button
              type="button"
              className="ps-auth-lang-pill"
              onClick={toggleLanguage}
              aria-label={t('profile.language_label')}
            >
              {currentLang === 'en' ? 'EN / 简体中文' : '简体中文 / EN'}
            </button>
          </div>

          <div className="studio-auth-panel-body">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default StudioAuthLayout;
