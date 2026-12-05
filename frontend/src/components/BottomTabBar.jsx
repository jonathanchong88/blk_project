import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, Calendar, PlayCircle, Images, Sparkles } from 'lucide-react';

const CLIENT_TABS = [
  { to: '/', labelKey: 'nav.home', icon: Home, end: true },
  { to: '/events', labelKey: 'nav.events', icon: Calendar, end: false },
  { to: '/teaching', labelKey: 'nav.teaching', icon: PlayCircle, end: false },
  { to: '/gallery', labelKey: 'nav.gallery', icon: Images, end: false },
  { to: '/connect', labelKey: 'nav.connect', icon: Sparkles, end: false },
];

function BottomTabBar() {
  const { t } = useTranslation();

  return (
    <nav className="bottom-tab-bar" aria-label="Client navigation">
      {CLIENT_TABS.map(({ to, labelKey, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `bottom-tab-link ${isActive ? 'active' : ''}`}
        >
          <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
          <span>{t(labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default BottomTabBar;
