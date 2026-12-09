import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n from '../i18n';
import App from '../App';
import { supabase } from '../supabase';

vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn().mockResolvedValue({}),
      resetPasswordForEmail: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock('../components/UserList', () => ({
  default: () => <div data-testid="studio-users">Studio Users List</div>,
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-path">{location.pathname}</div>;
}

describe('PS-404: Church Admin Studio Auth Redesign (/studio/login, /studio/signup, /studio/forgot-password)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
    supabase.auth.signInWithPassword.mockReset();
    supabase.auth.signUp.mockReset();
    supabase.auth.signOut.mockReset().mockResolvedValue({});
    supabase.auth.resetPasswordForEmail.mockReset();
  });

  it('redirects unauthenticated /studio/overview to /studio/login with split-card layout', () => {
    render(
      <MemoryRouter initialEntries={['/studio/overview']}>
        <App />
        <LocationDisplay />
      </MemoryRouter>
    );

    expect(screen.getByTestId('studio-auth-layout')).toBeInTheDocument();
    expect(screen.getByTestId('location-path')).toHaveTextContent('/studio/login');
    expect(screen.getByText('ADMIN STUDIO (/studio)')).toBeInTheDocument();
    expect(screen.getByText('ROLE-GATED ACCESS')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Client PWA/i })).toHaveAttribute('href', '/');
  });

  it('routes approved admin straight to /studio/overview and blocks regular member with inline error', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    // 1. Regular member rejected
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: { access_token: 'member-jwt' } },
      error: null,
    });
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ id: 2, role: 'member', is_active: true }),
      })
    );

    render(
      <MemoryRouter initialEntries={['/studio/login']}>
        <App />
        <LocationDisplay />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Leader Email/i), 'member@powerstation.my');
    await user.type(screen.getByLabelText(/Password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign In to Studio/i }));

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/Access denied/i);
    expect(alertSpy).not.toHaveBeenCalled();

    // 2. Approved admin succeeds -> /studio/overview
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: { access_token: 'admin-jwt' } },
      error: null,
    });
    global.fetch = vi.fn((url) => {
      if (String(url).includes('/api/profile')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ id: 1, role: 'admin', is_active: true }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    await user.click(screen.getByRole('button', { name: /Sign In to Studio/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-path')).toHaveTextContent('/studio/overview');
    });
  });

  it('checks email availability and passes requested_role on /studio/signup', async () => {
    const user = userEvent.setup();
    supabase.auth.signUp.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    global.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ exists: false }) })
    );

    render(
      <MemoryRouter initialEntries={['/studio/signup']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Username|Full Name/i), 'Daniel Tan');
    await user.type(screen.getByLabelText(/Leader Email/i), 'daniel@powerstation.my');
    await user.tab();

    await waitFor(() => {
      expect(screen.getByTestId('studio-email-available')).toHaveTextContent('✓ Email available');
    });

    await user.type(screen.getByLabelText(/Password/i), 'StrongPass123!');
    await user.selectOptions(screen.getByLabelText(/Requested Role/i), 'editor');
    await user.click(screen.getByRole('button', { name: /Submit Leader Request/i }));

    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'daniel@powerstation.my',
          options: {
            data: {
              username: 'Daniel Tan',
              requested_role: 'editor',
            },
          },
        })
      );
    });
  });

  it('dispatches recovery email on /studio/forgot-password with 60-minute confirmation banner', async () => {
    const user = userEvent.setup();
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    render(
      <MemoryRouter initialEntries={['/studio/forgot-password']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Leader Email/i), 'admin@powerstation.my');
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(screen.getByTestId('studio-forgot-dispatched')).toHaveTextContent(
        /✓ Recovery email dispatched.*60 minutes/i
      );
    });
  });

  it('switches Studio auth labels cleanly between EN and 简体中文', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/studio/login']}>
        <App />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /App Language|应用语言/i }));
    await waitFor(() => {
      expect(screen.getByText('同工管理后台登录')).toBeInTheDocument();
      expect(screen.getByText('角色权限受控')).toBeInTheDocument();
    });
  });
});
