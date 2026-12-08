import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { StudioOverview } from '../components/StudioPages';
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
vi.mock('../components/UserList', () => ({
  default: () => <div data-testid="studio-user-list">UserList Component</div>,
}));
vi.mock('../components/CreateEvent', () => ({
  default: () => <div data-testid="studio-create-event">CreateEvent Form</div>,
}));
vi.mock('../components/CreateEditNews', () => ({
  default: () => <div data-testid="studio-create-news">CreateEditNews Form</div>,
}));
vi.mock('../components/WorshipServicePlanner', () => ({
  default: () => <div data-testid="studio-worship-planner">WorshipServicePlanner</div>,
}));

describe('PS-105: Mount Existing Admin Tools in /studio/*', () => {
  const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('renders 4 KPI summary counts and UserList inside StudioOverview', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/users')) {
        return {
          ok: true,
          json: async () => [
            { id: '1', is_active: false },
            { id: '2', is_active: false },
            { id: '3', is_active: true },
          ],
        };
      }
      if (String(url).includes('/api/events')) {
        return {
          ok: true,
          json: async () => [
            { id: 10, date: futureDate },
            { id: 11, date: futureDate },
            { id: 12, date: pastDate },
          ],
        };
      }
      if (String(url).includes('/api/worship/team')) {
        return {
          ok: true,
          json: async () => [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }],
        };
      }
      if (String(url).includes('/api/salvation/commitments')) {
        return {
          ok: true,
          json: async () => [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }],
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioOverview token="admin-jwt" BASE_URL="" userRole="admin" currentUserId="1" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('kpi-pending')).toHaveTextContent('2');
    });

    expect(screen.getByTestId('kpi-events')).toHaveTextContent('2');
    expect(screen.getByTestId('kpi-worship')).toHaveTextContent('4');
    expect(screen.getByTestId('kpi-salvation')).toHaveTextContent('5');
    expect(screen.getByTestId('studio-user-list')).toBeInTheDocument();
  });

  it.each([
    ['/studio/events/create', 'studio-create-event'],
    ['/studio/news/create', 'studio-create-news'],
    ['/studio/worship/planner/10', 'studio-worship-planner'],
  ])(
    'mounts %s inside StudioShell for approved admin users',
    async (routePath, expectedTestId) => {
      localStorage.setItem('token', 'admin-jwt');
      vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
        if (String(url).includes('/api/profile')) {
          return {
            ok: true,
            json: async () => ({
              id: 'u-1',
              role: 'admin',
              full_name: 'Ps. Daniel Tan',
              is_active: true,
            }),
          };
        }
        return { ok: true, json: async () => [] };
      });

      render(
        <MemoryRouter initialEntries={[routePath]}>
          <App />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId(expectedTestId)).toBeInTheDocument();
      });
      expect(screen.getByRole('link', { name: /Open Client PWA/i })).toBeInTheDocument();
    }
  );

  it('redirects non-admin users from /studio/events/create back to Client Home /', async () => {
    localStorage.setItem('token', 'member-jwt');
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/profile')) {
        return {
          ok: true,
          json: async () => ({
            id: 'u-2',
            role: 'member',
            full_name: 'Regular Member',
            is_active: true,
          }),
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/studio/events/create']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-home')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('studio-create-event')).not.toBeInTheDocument();
  });
});
