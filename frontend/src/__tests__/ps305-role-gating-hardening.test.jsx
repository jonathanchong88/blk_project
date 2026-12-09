import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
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
  default: () => <div data-testid="client-home">Client Home</div>,
}));
vi.mock('../components/CreateEvent', () => ({
  default: () => <div data-testid="create-event-page">Create Event</div>,
}));
vi.mock('../components/CreateEditNews', () => ({
  default: () => <div data-testid="create-news-page">Create News</div>,
}));
vi.mock('../components/CreateEditSong', () => ({
  default: () => <div data-testid="create-song-page">Create Song</div>,
}));
vi.mock('../components/WelcomeManager', () => ({
  default: () => <div data-testid="welcome-manager-page">Welcome Manager</div>,
}));
vi.mock('../components/EditProfile', () => ({
  default: () => <div data-testid="edit-profile-page">Edit Profile</div>,
}));
vi.mock('../components/PendingApproval', () => ({
  default: () => <div data-testid="pending-approval-page">Pending Approval</div>,
}));

function mockProfileResponse(profile) {
  global.fetch = vi.fn((url) => {
    if (String(url).includes('/api/profile')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(profile) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  });
}

describe('PS-305: Frontend Legacy Editor/Admin Route Role-Gating', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it.each([
    '/events/create',
    '/news/create',
    '/worship/songs/create',
    '/admin/welcome-section',
    '/users/1/edit',
  ])('redirects regular member away from %s to /', async (route) => {
    localStorage.setItem('token', 'member-jwt');
    mockProfileResponse({ id: 1, username: 'member1', role: 'member', is_active: true });

    render(
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-home')).toBeInTheDocument();
    });
  });

  it('redirects unapproved admin (is_active: false) away from /events/create to /', async () => {
    localStorage.setItem('token', 'pending-admin-jwt');
    mockProfileResponse({ id: 2, username: 'pending', role: 'admin', is_active: false });

    render(
      <MemoryRouter initialEntries={['/events/create']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByTestId('create-event-page')).not.toBeInTheDocument();
      expect(screen.getByTestId('pending-approval-page')).toBeInTheDocument();
    });
  });

  it('allows approved editor to access /events/create', async () => {
    localStorage.setItem('token', 'editor-jwt');
    mockProfileResponse({ id: 3, username: 'editor1', role: 'editor', is_active: true });

    render(
      <MemoryRouter initialEntries={['/events/create']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('create-event-page')).toBeInTheDocument();
    });
  });
});
