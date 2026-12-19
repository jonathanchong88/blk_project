import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import Home from '../components/Home';

vi.mock('../hooks/usePushNotifications', () => ({
  usePushNotifications: () => ({
    permission: 'granted',
    subscribeToPush: vi.fn(),
  }),
}));

describe('PS-102: Client PWA Home (/) Refresh', () => {
  const twoDaysFromNow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const fiveDaysFromNow = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('renders Next Service Hero Card and Latest News Feed when logged out (hides Worship Schedule)', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/events')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 50,
              title: 'Sunday Celebration Service',
              date: twoDaysFromNow,
              location: 'Main Sanctuary, LCMS Balakong',
            },
          ],
        };
      }
      if (String(url).includes('/api/news')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 9,
              title: 'December Food Bank Drive',
              date_from: twoDaysFromNow,
              date_to: fiveDaysFromNow,
              description: 'Bless 100 local families',
            },
          ],
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Home BASE_URL="" token={null} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Sunday Celebration Service')).toBeInTheDocument();
    });

    expect(screen.getByText('NEXT SERVICE • IN 2 DAYS')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1-Tap Check-In Pass' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: 'Setlist' })).toHaveAttribute('href', '/events/50');
    expect(screen.getByText('December Food Bank Drive')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /December Food Bank Drive/i })).toHaveAttribute('href', '/news/9');
    expect(screen.getByRole('link', { name: 'View all →' })).toHaveAttribute('href', '/news');
    expect(screen.queryByText('My Worship Schedule')).not.toBeInTheDocument();
  });

  it('renders My Worship Schedule card when logged in with upcoming serving assignments', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/profile')) {
        return {
          ok: true,
          json: async () => ({ id: 7, email: 'worship@powerstation.my', role: 'member' }),
        };
      }
      if (String(url).includes('/api/worship/schedule')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 301,
              event_id: 50,
              member: { email: 'worship@powerstation.my' },
              role: { name: 'Acoustic Guitar' },
            },
          ],
        };
      }
      if (String(url).includes('/api/events')) {
        return {
          ok: true,
          json: async () => [
            { id: 50, title: 'Sunday Celebration Service', date: twoDaysFromNow },
          ],
        };
      }
      if (String(url).includes('/api/news')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Home BASE_URL="" token="member-jwt" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('My Worship Schedule')).toBeInTheDocument();
      expect(screen.getByText('Acoustic Guitar')).toBeInTheDocument();
    });
  });

  it('renders empty states cleanly and supports 中文 labels', async () => {
    await i18n.changeLanguage('zh');
    vi.spyOn(window, 'fetch').mockResolvedValue({ ok: true, json: async () => [] });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Home BASE_URL="" token={null} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('目前没有即将到来的活动。')).toBeInTheDocument();
    });
    expect(screen.getByText('最新教会消息')).toBeInTheDocument();
    expect(screen.getByText('暂无最新新闻。')).toBeInTheDocument();
  });
});
