import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import i18n from '../i18n';
import TopBar from '../components/TopBar';
import BottomTabBar from '../components/BottomTabBar';
import ClientShell from '../components/ClientShell';
import StudioShell from '../components/StudioShell';
import ProtectedRoute, { STUDIO_ROLES } from '../components/ProtectedRoute';
import App from '../App';

vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      signOut: vi.fn().mockResolvedValue({}),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

vi.mock('../components/Home', () => ({
  default: () => <div data-testid="page-home">Home Page</div>,
}));
vi.mock('../components/Events', () => ({
  default: () => <div data-testid="page-events">Events Page</div>,
}));
vi.mock('../components/TeachingHub', () => ({
  default: () => <div data-testid="page-teaching">Teaching Hub Page</div>,
}));
vi.mock('../components/Activities', () => ({
  default: () => <div data-testid="page-gallery">Gallery Activities Page</div>,
}));
vi.mock('../components/Salvation', () => ({
  default: () => <div data-testid="page-connect">Connect Salvation Page</div>,
}));
vi.mock('../components/UserList', () => ({
  default: () => <div data-testid="studio-users">Studio Users List</div>,
}));
vi.mock('../components/WorshipSchedule', () => ({
  default: () => <div data-testid="studio-worship-schedule">Studio Worship Schedule</div>,
}));
vi.mock('../components/SalvationList', () => ({
  default: () => <div data-testid="studio-salvation-list">Studio Salvation List</div>,
}));
vi.mock('../components/WelcomeManager', () => ({
  default: () => <div data-testid="studio-welcome-manager">Studio Welcome Manager</div>,
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-path">{location.pathname}</div>;
}

describe('PS-101: Two-Mode Shell Split', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('PWA Manifest & CSS Design Tokens', () => {
    it('configures Power Station (活力站) branding and colors in manifest.json', () => {
      const manifestPath = resolve(process.cwd(), 'public/manifest.json');
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

      expect(manifest.name).toBe('Power Station (活力站)');
      expect(manifest.short_name).toBe('Power Station');
      expect(manifest.theme_color).toBe('#FE5708');
      expect(manifest.background_color).toBe('#1A1A1A');
      expect(manifest.display).toBe('standalone');
    });

    it('defines Power Station CSS custom properties in App.css', () => {
      const cssPath = resolve(process.cwd(), 'src/App.css');
      const css = readFileSync(cssPath, 'utf-8');

      expect(css).toContain('--ps-orange: #FE5708');
      expect(css).toContain('--ps-charcoal: #1A1A1A');
      expect(css).toContain('--ps-gold: #B87D00');
    });
  });

  describe('Client Mode: TopBar, BottomTabBar & ClientShell', () => {
    it('renders all 5 bottom navigation tabs with correct hrefs and active state', () => {
      render(
        <MemoryRouter initialEntries={['/teaching']}>
          <BottomTabBar />
        </MemoryRouter>
      );

      const expectedTabs = [
        { name: 'Home', href: '/' },
        { name: 'Events', href: '/events' },
        { name: 'Teaching', href: '/teaching' },
        { name: 'Gallery', href: '/gallery' },
        { name: 'Connect', href: '/connect' },
      ];

      for (const tab of expectedTabs) {
        const link = screen.getByRole('link', { name: tab.name });
        expect(link).toHaveAttribute('href', tab.href);
      }

      expect(screen.getByRole('link', { name: 'Teaching' })).toHaveClass('active');
      expect(screen.getByRole('link', { name: 'Home' })).not.toHaveClass('active');
    });

    it('hides Studio switch button for logged-out, regular member, and unapproved users', () => {
      const { rerender } = render(
        <MemoryRouter>
          <TopBar token={null} logout={vi.fn()} userRole={null} isApproved={true} />
        </MemoryRouter>
      );
      expect(screen.queryByRole('link', { name: /studio/i })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /login/i })).toHaveAttribute('href', '/login');

      rerender(
        <MemoryRouter>
          <TopBar token="tok" logout={vi.fn()} userRole="member" isApproved={true} />
        </MemoryRouter>
      );
      expect(screen.queryByRole('link', { name: /studio/i })).not.toBeInTheDocument();

      rerender(
        <MemoryRouter>
          <TopBar token="tok" logout={vi.fn()} userRole="admin" isApproved={false} />
        </MemoryRouter>
      );
      expect(screen.queryByRole('link', { name: /studio/i })).not.toBeInTheDocument();
    });

    it.each(STUDIO_ROLES)(
      'shows Studio switch button for approved %s users',
      (role) => {
        render(
          <MemoryRouter>
            <TopBar token="tok" logout={vi.fn()} userRole={role} isApproved={true} />
          </MemoryRouter>
        );

        const studioLink = screen.getByRole('link', { name: /studio/i });
        expect(studioLink).toHaveAttribute('href', '/studio/overview');
      }
    );

    it('switches Client shell labels between English and 中文', async () => {
      const user = userEvent.setup();
      render(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              element={
                <ClientShell
                  token="tok"
                  logout={vi.fn()}
                  userRole="admin"
                  isApproved={true}
                />
              }
            >
              <Route path="/" element={<div>Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Studio' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Toggle language' }));

      expect(screen.getByRole('link', { name: '首页' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '活动' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '教导' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '相册' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '连结' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '管理后台' })).toBeInTheDocument();
    });

    it('shows PendingApproval inside ClientShell when token is present but not approved', () => {
      render(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              element={
                <ClientShell
                  token="tok"
                  logout={vi.fn()}
                  userRole="member"
                  isApproved={false}
                />
              }
            >
              <Route path="/" element={<div>Protected Home Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText(/Account Under Review/i)).toBeInTheDocument();
      expect(screen.queryByText('Protected Home Content')).not.toBeInTheDocument();
    });
  });

  describe('Church Admin Studio: Role-Gating & StudioShell', () => {
    const renderStudioGuard = (props) =>
      render(
        <MemoryRouter initialEntries={['/studio/overview']}>
          <Routes>
            <Route path="/" element={<div data-testid="redirected-home">Client Home</div>} />
            <Route
              path="/studio/overview"
              element={
                <ProtectedRoute
                  allowedRoles={STUDIO_ROLES}
                  unauthorizedRedirect="/"
                  {...props}
                >
                  <div data-testid="studio-secret">Studio Overview</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      );

    it('redirects logged-out users away from /studio/* to /', () => {
      renderStudioGuard({ token: null, userRole: null, isApproved: true, profileLoading: false });
      expect(screen.getByTestId('redirected-home')).toBeInTheDocument();
      expect(screen.queryByTestId('studio-secret')).not.toBeInTheDocument();
    });

    it('redirects regular members away from /studio/* to /', () => {
      renderStudioGuard({ token: 'tok', userRole: 'member', isApproved: true, profileLoading: false });
      expect(screen.getByTestId('redirected-home')).toBeInTheDocument();
    });

    it('redirects unapproved admin users away from /studio/* to /', () => {
      renderStudioGuard({ token: 'tok', userRole: 'admin', isApproved: false, profileLoading: false });
      expect(screen.getByTestId('redirected-home')).toBeInTheDocument();
    });

    it('shows loading state while profile is loading instead of redirecting prematurely', () => {
      renderStudioGuard({ token: 'tok', userRole: null, isApproved: true, profileLoading: true });
      expect(screen.getByRole('status')).toHaveTextContent('Loading Studio...');
      expect(screen.queryByTestId('redirected-home')).not.toBeInTheDocument();
    });

    it.each(STUDIO_ROLES)(
      'allows approved %s users into /studio/*',
      (role) => {
        renderStudioGuard({ token: 'tok', userRole: role, isApproved: true, profileLoading: false });
        expect(screen.getByTestId('studio-secret')).toBeInTheDocument();
      }
    );

    it('renders StudioShell with Studio nav links and Open Client PWA switcher', () => {
      render(
        <MemoryRouter initialEntries={['/studio/overview']}>
          <Routes>
            <Route
              path="/studio"
              element={
                <StudioShell
                  userRole="admin"
                  currentUserName="Ps. Daniel Tan"
                  logout={vi.fn()}
                />
              }
            >
              <Route path="overview" element={<div>Overview Body</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/studio/overview');
      expect(screen.getByRole('link', { name: 'Worship' })).toHaveAttribute('href', '/studio/worship');
      expect(screen.getByRole('link', { name: 'QR Scanner' })).toHaveAttribute('href', '/studio/scanner');
      expect(screen.getByRole('link', { name: 'CMS' })).toHaveAttribute('href', '/studio/cms');
      expect(screen.getByRole('link', { name: 'CRM & Push' })).toHaveAttribute('href', '/studio/crm');
      expect(screen.getByRole('link', { name: 'Welcome Manager' })).toHaveAttribute('href', '/studio/welcome');
      expect(screen.getByRole('link', { name: /Open Client PWA/i })).toHaveAttribute('href', '/');
      expect(screen.getByText('Ps. Daniel Tan (admin)')).toBeInTheDocument();
      expect(screen.getByText('/studio/overview')).toBeInTheDocument();
    });
  });

  describe('Legacy Route Redirects & App Integration', () => {
    it.each([
      ['/salvation', '/connect', 'page-connect'],
      ['/activities', '/gallery', 'page-gallery'],
      ['/worship/songs', '/teaching', 'page-teaching'],
    ])('redirects legacy route %s to %s', (legacyPath, targetPath, testId) => {
      render(
        <MemoryRouter initialEntries={[legacyPath]}>
          <App />
          <LocationDisplay />
        </MemoryRouter>
      );

      expect(screen.getByTestId(testId)).toBeInTheDocument();
      expect(screen.getByTestId('location-path')).toHaveTextContent(targetPath);
    });

    it('redirects unauthenticated /studio/overview directly to /studio/login', () => {
      render(
        <MemoryRouter initialEntries={['/studio/overview']}>
          <App />
          <LocationDisplay />
        </MemoryRouter>
      );

      expect(screen.getByTestId('studio-auth-layout')).toBeInTheDocument();
      expect(screen.getByTestId('location-path')).toHaveTextContent('/studio/login');
    });

    it('allows authenticated admin into /studio/overview after /api/profile resolves', async () => {
      localStorage.setItem('token', 'admin-jwt');
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          id: 'u-1',
          role: 'admin',
          full_name: 'Ps. Daniel Tan',
          is_active: true,
        }),
      });

      render(
        <MemoryRouter initialEntries={['/studio/overview']}>
          <App />
          <LocationDisplay />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('kpi-pending')).toBeInTheDocument();
      });
      expect(screen.getByTestId('location-path')).toHaveTextContent('/studio/overview');
      expect(screen.getByRole('link', { name: /Open Client PWA/i })).toBeInTheDocument();
    });
  });
});
