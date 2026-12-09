import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import { StudioOverview } from '../components/StudioPages';
import StudioQrScanner from '../components/StudioQrScanner';
import ProtectedRoute, { STUDIO_ROLES } from '../components/ProtectedRoute';
import { buildAttendanceCsv, buildAttendanceFilename } from '../utils/csvExport';

vi.mock('../components/UserList', () => ({
  default: () => <div data-testid="mock-user-list">User List</div>,
}));

const sampleAnalytics30d = {
  range: '30d',
  events_trend: [
    {
      id: 'ev-1',
      title: 'Sunday Celebration',
      date: '2026-12-06T10:00:00.000Z',
      rsvp_count: 40,
      checked_in_count: 32,
      conversion_pct: 80,
    },
  ],
  crm_pipeline: { new: 3, contacted: 2, connected: 5, total: 10 },
  push_subscribers: 28,
};

const sampleAnalytics90d = {
  range: '90d',
  events_trend: [
    {
      id: 'ev-2',
      title: 'Youth Night',
      date: '2026-10-18T19:30:00.000Z',
      rsvp_count: 25,
      checked_in_count: 20,
      conversion_pct: 80,
    },
  ],
  crm_pipeline: { new: 4, contacted: 3, connected: 7, total: 14 },
  push_subscribers: 28,
};

const sampleEvents = [
  { id: 10, title: 'Sunday Celebration', date: '2026-12-06T10:00:00.000Z' },
];

const sampleAttendees = [
  { id: 1, name: '林恩典', username: 'gracelin', phone: '012-1111111', checked_in: true },
  { id: 2, name: 'Daniel Tan', username: 'danielt', phone: '012-2222222', checked_in: false },
];

describe('PS-302: Studio Attendance & Ministry Analytics + Event Roster CSV Export', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('builds UTF-8 BOM CSV with Chinese names and proper escaping', () => {
    const csv = buildAttendanceCsv(sampleEvents[0], sampleAttendees);
    const filename = buildAttendanceFilename(sampleEvents[0]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"林恩典"');
    expect(csv).toContain('"Checked In"');
    expect(csv).toContain('"Not Arrived"');
    expect(filename).toBe('attendance-sunday-celebration-2026-12-06.csv');
  });

  it('renders StudioOverview analytics trends and switches date ranges', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((url) => {
      if (url.includes('/api/studio/analytics?range=90d')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleAnalytics90d) });
      }
      if (url.includes('/api/studio/analytics')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleAnalytics30d) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    render(
      <MemoryRouter initialEntries={['/studio/overview']}>
        <StudioOverview token="admin-jwt" BASE_URL="" userRole="admin" currentUserId={1} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Sunday Celebration')).toBeInTheDocument();
    });
    expect(screen.getByText(/32\/40 \(80%/)).toBeInTheDocument();
    expect(screen.getByTestId('analytics-push-count')).toHaveTextContent('28');

    await user.click(screen.getByRole('button', { name: 'Last 90 Days' }));
    await waitFor(() => {
      expect(screen.getByText('Youth Night')).toBeInTheDocument();
    });
  });

  it('renders StudioQrScanner attendance roster, filters by status, toggles check-in, and exports CSV', async () => {
    const user = userEvent.setup();
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    global.URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    global.fetch = vi.fn((url, options = {}) => {
      if (url.includes('/api/events/checkin') && options.method === 'PUT') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) });
      }
      if (url.includes('/api/events/checkin')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleAttendees) });
      }
      if (url.includes('/api/events')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleEvents) });
      }
      if (url.includes('/api/users')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleAttendees) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    render(
      <MemoryRouter initialEntries={['/studio/scanner?eventId=10']}>
        <StudioQrScanner token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Daniel Tan')).toBeInTheDocument();
    });
    expect(screen.getAllByText('林恩典').length).toBeGreaterThanOrEqual(1);

    // Filter to Not Arrived
    await user.click(screen.getByRole('button', { name: 'Not Arrived' }));
    expect(screen.getByText('Daniel Tan')).toBeInTheDocument();

    // Toggle manual check-in for Daniel Tan
    await user.click(screen.getByRole('button', { name: 'Check In' }));
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/events/checkin',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ event_id: '10', user_id: 2, checked_in: true }),
        })
      );
    });

    // Export CSV
    await user.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(global.URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('redirects non-studio member away from /studio/overview and renders Chinese labels when switched to zh', async () => {
    render(
      <MemoryRouter initialEntries={['/studio/overview']}>
        <Routes>
          <Route
            path="/studio/overview"
            element={
              <ProtectedRoute
                token="member-jwt"
                allowedRoles={STUDIO_ROLES}
                userRole="member"
                isApproved={true}
                profileLoading={false}
                unauthorizedRedirect="/"
              >
                <div>Studio Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<div data-testid="client-home">Client Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('client-home')).toBeInTheDocument();

    await i18n.changeLanguage('zh');
    expect(i18n.t('analytics.title')).toBe('出席与事工趋势');
    expect(i18n.t('scanner.export_csv')).toBe('导出 CSV');
  });
});
