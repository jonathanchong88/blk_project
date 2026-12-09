import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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

describe('PS-403: Client Mode PWA Auth Redesign (/login, /signup, /forgot-password)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
    supabase.auth.signInWithPassword.mockReset();
    supabase.auth.signUp.mockReset();
    supabase.auth.signOut.mockReset().mockResolvedValue({});
    supabase.auth.resetPasswordForEmail.mockReset();
  });

  it('renders /login inside full-bleed AuthLayout (no BottomTabBar) with hero, segmented toggle, Show password, and Guest link', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByTestId('auth-layout')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Bottom/i })).not.toBeInTheDocument();
    expect(screen.getByText('Power Station 活力站')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Log In/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: /Continue as Guest/i })).toHaveAttribute(
      'href',
      '/events'
    );

    const passwordInput = screen.getByLabelText(/Password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('checks email availability on /signup and shows ✓ Available or inline error without alert()', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    global.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ exists: false }) })
    );

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('tab', { name: /Sign Up/i })).toHaveAttribute('aria-selected', 'true');
    const emailInput = screen.getByLabelText(/Email/i);
    await user.type(emailInput, 'newmember@powerstation.my');
    await user.tab();

    await waitFor(() => {
      expect(screen.getByTestId('email-available-badge')).toHaveTextContent('✓ Available');
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('blocks unapproved account (is_active: false) on login with inline warning banner and signs out', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'pending-jwt' } },
      error: null,
    });
    global.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 5, is_active: false }) })
    );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Email/i), 'pending@powerstation.my');
    await user.type(screen.getByLabelText(/Password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /^Log ?In$/i }));

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('sends password reset link on /forgot-password and renders green confirmation banner', async () => {
    const user = userEvent.setup();
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Email/i), 'member@powerstation.my');
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(screen.getByTestId('forgot-sent-banner')).toHaveTextContent('✓ Reset link sent!');
    });
  });

  it('switches language between EN and 中文 from AuthLayout header', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /App Language|应用语言/i }));
    await waitFor(() => {
      expect(screen.getByText('以访客身份浏览活动 →')).toBeInTheDocument();
    });
  });
});
