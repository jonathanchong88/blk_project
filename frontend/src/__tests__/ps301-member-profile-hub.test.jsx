import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import Profile from '../components/Profile';
import EditProfile from '../components/EditProfile';
import ProtectedRoute from '../components/ProtectedRoute';

const mockSubscribeToPush = vi.fn().mockResolvedValue(true);
const mockUnsubscribeFromPush = vi.fn().mockResolvedValue(true);

let mockPushState = {
  permission: 'default',
  isSubscribed: false,
  pushStatus: 'idle',
  pushError: '',
  subscribeToPush: mockSubscribeToPush,
  unsubscribeFromPush: mockUnsubscribeFromPush,
};

vi.mock('../hooks/usePushNotifications', () => ({
  usePushNotifications: () => mockPushState,
}));

const sampleProfile = {
  id: 'user-101',
  username: 'gracelin',
  email: 'grace@powerstation.my',
  name: 'Grace Lin',
  age: 26,
  address: 'Balakong, Selangor',
  phone: '012-3456789',
  avatar_url: '',
  role: 'member',
  is_active: true,
  upcoming_rsvps: [
    {
      id: 'ev-1',
      title: 'Sunday Celebration Service',
      date: '2027-05-02T10:00:00.000Z',
      location: 'Main Sanctuary',
      checked_in: false,
    },
  ],
  attendance_history: [
    {
      id: 'ev-0',
      title: 'Good Friday Night',
      date: '2026-04-03T19:30:00.000Z',
      checked_in: true,
    },
  ],
};

const sampleSchedule = [
  {
    id: 'sched-1',
    event_id: 'ev-1',
    rsvp_status: 'pending',
    role: { id: 'role-1', name: 'Worship Leader' },
    member: { id: 'm-1', name: 'Grace Lin', email: 'grace@powerstation.my' },
  },
];

const sampleEvents = [
  {
    id: 'ev-1',
    title: 'Sunday Celebration Service',
    date: '2027-05-02T10:00:00.000Z',
  },
];

describe('PS-301: Member Self-Service Profile Hub (/profile)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
    mockSubscribeToPush.mockClear();
    mockUnsubscribeFromPush.mockClear();
    mockPushState = {
      permission: 'default',
      isSubscribed: false,
      pushStatus: 'idle',
      pushError: '',
      subscribeToPush: mockSubscribeToPush,
      unsubscribeFromPush: mockUnsubscribeFromPush,
    };
  });

  it('redirects logged-out users visiting /profile to /login', () => {
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route
            path="/profile"
            element={
              <ProtectedRoute token={null}>
                <Profile token={null} BASE_URL="" />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('login-page')).toBeInTheDocument();
  });

  it('renders member profile, upcoming RSVPs with 1-tap QR Pass modal, attendance history, and worship roster', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((url, options = {}) => {
      if (url.includes('/api/profile?include=activity')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleProfile) });
      }
      if (url.includes('/api/worship/schedule') && options.method === 'PUT') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ id: 'sched-1', rsvp_status: 'confirmed' }),
        });
      }
      if (url.includes('/api/worship/schedule')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleSchedule) });
      }
      if (url.includes('/api/events')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleEvents) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <Profile token="jwt-token" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Grace Lin')).toBeInTheDocument();
    });

    expect(screen.getByText('@gracelin')).toBeInTheDocument();
    expect(screen.getAllByText('Sunday Celebration Service').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Good Friday Night')).toBeInTheDocument();
    expect(screen.getByText('Worship Leader')).toBeInTheDocument();

    // 1-tap QR Pass modal
    await user.click(screen.getByRole('button', { name: /Show QR Pass/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Worship serving RSVP confirmation
    await user.click(screen.getByRole('button', { name: /Confirm/i }));
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:5001/api/worship/schedule',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ id: 'sched-1', rsvp_status: 'confirmed' }),
        })
      );
    });
  });

  it('toggles Web Push subscription and switches language between EN and 中文', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((url) => {
      if (url.includes('/api/profile')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleProfile) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/profile']}>
        <Profile token="jwt-token" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Grace Lin')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Enable Push/i }));
    expect(mockSubscribeToPush).toHaveBeenCalledWith('jwt-token', '');

    // Switch language to Chinese
    await user.click(screen.getByRole('button', { name: '中文' }));
    await waitFor(() => {
      expect(screen.getByText('我的报名与 QR 通行证')).toBeInTheDocument();
    });

    // Subscribed state shows Unsubscribe button
    mockPushState = { ...mockPushState, isSubscribed: true, pushStatus: 'subscribed' };
    rerender(
      <MemoryRouter initialEntries={['/profile']}>
        <Profile token="jwt-token" BASE_URL="" />
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: /取消订阅|Unsubscribe/i }));
    expect(mockUnsubscribeFromPush).toHaveBeenCalledWith('jwt-token', '');
  });

  it('renders EditProfile with disabled role select for regular member and saves changes', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((url, options = {}) => {
      if (url.includes('/api/profile') && options.method === 'PUT') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleProfile) });
      }
      if (url.includes('/api/profile')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleProfile) });
      }
      if (url.includes('/api/roles')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: '1', name: 'member' },
              { id: '2', name: 'admin' },
            ]),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(
      <MemoryRouter initialEntries={['/profile/edit']}>
        <Routes>
          <Route
            path="/profile/edit"
            element={<EditProfile token="jwt-token" BASE_URL="" currentUserRole="member" />}
          />
          <Route path="/profile" element={<div data-testid="profile-home">Saved Profile</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Grace Lin')).toBeInTheDocument();
    });

    const roleSelect = screen.getByLabelText('Role');
    expect(roleSelect).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      expect(screen.getByTestId('profile-home')).toBeInTheDocument();
    });
  });
});
