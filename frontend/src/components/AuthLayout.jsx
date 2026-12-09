import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import './Auth.css';

function AuthLayout() {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language || 'en').startsWith('zh') ? 'zh' : 'en';

  const toggleLanguage = () => {
    i18n.changeLanguage(currentLang === 'en' ? 'zh' : 'en');
  };

  return (
    <div className="ps-auth-backdrop">
      <div className="ps-auth-shell" data-testid="auth-layout">
        <header className="ps-auth-topbar">
          <Link to="/" className="ps-auth-home-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{t('auth.back_home')}</span>
          </Link>
          <button
            type="button"
            className="ps-auth-lang-pill"
            onClick={toggleLanguage}
            aria-label={t('profile.language_label')}
          >
            {currentLang === 'en' ? 'EN / 中文' : '中文 / EN'}
          </button>
        </header>

        <main className="ps-auth-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AuthLayout;
