import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import { formatPassCode, encodeQrPayload, parseQrPayload } from '../utils/qrPass';
import QrCheckInPass from '../components/QrCheckInPass';
import Events from '../components/Events';
import StudioQrScanner from '../components/StudioQrScanner';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: () => Promise.resolve('data:image/png;base64,MOCK_QR_DATA'),
  },
}));

describe('PS-102: Events 1-Tap RSVP, PWA QR Pass & Studio QR Scanner', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('qrPass utilities', () => {
    it('encodes and parses valid PS:<eventId>:<userId> payloads', () => {
      const payload = encodeQrPayload(42, 'user-849');
      expect(payload).toBe('PS:42:user-849');
      expect(parseQrPayload(payload)).toEqual({ eventId: '42', userId: 'user-849' });
    });

    it('rejects malformed or empty QR payloads', () => {
      expect(parseQrPayload('')).toBeNull();
      expect(parseQrPayload('https://example.com')).toBeNull();
      expect(parseQrPayload('PS:only-one-part')).toBeNull();
      expect(parseQrPayload(null)).toBeNull();
    });

    it('formats human-readable BLK pass codes deterministically', () => {
      expect(formatPassCode(42, '2026-12-24T19:30:00Z')).toBe('BLK-2026-0042');
      expect(formatPassCode('abc9876', '2026-12-24T19:30:00Z')).toBe('BLK-2026-9876');
    });
  });

  describe('QrCheckInPass component', () => {
    it('renders QR image, pass code, member info, and READY TO SCAN vs CHECKED IN status', async () => {
      const { rerender } = render(
        <QrCheckInPass
          eventId={10}
          eventTitle="Christmas Eve Service"
          eventDate="2026-12-24T19:30:00Z"
          userId={849}
          memberName="Jonathan Chong"
          memberRole="member"
          checkedIn={false}
        />
      );

      expect(screen.getByText('PWA CHECK-IN PASS')).toBeInTheDocument();
      expect(screen.getByText('READY TO SCAN')).toBeInTheDocument();
      expect(screen.getByText('BLK-2026-0849')).toBeInTheDocument();
      expect(screen.getByText('Jonathan Chong • Member')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByAltText('QR Pass BLK-2026-0849')).toHaveAttribute(
          'src',
          'data:image/png;base64,MOCK_QR_DATA'
        );
      });

      rerender(
        <QrCheckInPass
          eventId={10}
          eventTitle="Christmas Eve Service"
          eventDate="2026-12-24T19:30:00Z"
          userId={849}
          memberName="Jonathan Chong"
          memberRole="member"
          checkedIn={true}
        />
      );

      expect(screen.getByText('CHECKED IN ✓')).toBeInTheDocument();
    });
  });

  describe('Events 1-Tap RSVP & Filter Pills', () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const pastDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const sampleEvents = [
      {
        id: 101,
        title: 'Youth Prayer Night',
        date: futureDate,
        location: 'Youth Hall',
        likes_count: 3,
        attendees_count: 12,
        is_attending: false,
        checked_in: false,
      },
      {
        id: 102,
        title: 'Past Harvest Celebration',
        date: pastDate,
        location: 'Main Sanctuary',
        likes_count: 9,
        attendees_count: 45,
        is_attending: false,
        checked_in: false,
      },
    ];

    it('filters Upcoming / My RSVPs / Past and performs 1-Tap RSVP revealing the QR pass', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        if (String(url).includes('/api/events')) {
          return { ok: true, json: async () => sampleEvents };
        }
        if (String(url).includes('/api/profile')) {
          return {
            ok: true,
            json: async () => ({ id: 849, full_name: 'Jonathan Chong', role: 'member' }),
          };
        }
        if (String(url).includes('/api/likes')) {
          return { ok: true, json: async () => [] };
        }
        if (String(url).includes('/api/attendees') && opts?.method === 'POST') {
          return { ok: true, json: async () => ({ attending: true }) };
        }
        return { ok: true, json: async () => ({}) };
      });

      render(
        <MemoryRouter initialEntries={['/events']}>
          <Events token="member-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Youth Prayer Night')).toBeInTheDocument();
      });

      expect(screen.queryByTestId('qr-checkin-pass')).not.toBeInTheDocument();
      expect(screen.getByText(/12 attending/)).toBeInTheDocument();

      // Click 1-Tap RSVP
      await user.click(screen.getByRole('button', { name: '1-Tap RSVP' }));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/attendees',
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ event_id: 101 }),
          })
        );
      });

      expect(screen.getByRole('button', { name: 'Going ✓' })).toBeInTheDocument();
      expect(screen.getByText(/13 attending/)).toBeInTheDocument();
      expect(screen.getAllByTestId('qr-checkin-pass').length).toBeGreaterThanOrEqual(1);

      // Dismiss auto-opened QR modal before switching to Past tab
      await user.keyboard('{Escape}');
      // Switch to Past tab
      await user.click(screen.getByRole('tab', { name: 'Past' }));
      expect(screen.getByText('Past Harvest Celebration')).toBeInTheDocument();
      expect(screen.queryByText('Youth Prayer Night')).not.toBeInTheDocument();
    });

    it('redirects logged-out user to /login when clicking 1-Tap RSVP', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'alert').mockImplementation(() => {});
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => sampleEvents,
      });

      render(
        <MemoryRouter initialEntries={['/events']}>
          <Routes>
            <Route path="/events" element={<Events token={null} BASE_URL="" />} />
            <Route path="/login" element={<div data-testid="login-screen">Login</div>} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Youth Prayer Night')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: '1-Tap RSVP' }));
      expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    });
  });

  describe('StudioQrScanner component', () => {
    const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const setupScannerMocks = () => {
      return vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        if (String(url).includes('/api/events/checkin') && opts?.method === 'POST') {
          const body = JSON.parse(opts.body);
          const name = String(body.user_id) === '849' ? 'Jonathan Chong' : 'Marcus Lee';
          return {
            ok: true,
            json: async () => ({
              success: true,
              attendee: { id: body.user_id, name, checked_in: true },
            }),
          };
        }
        if (String(url).includes('/api/events/checkin')) {
          return {
            ok: true,
            json: async () => [
              { id: '1', name: 'Rachel Lim', username: 'rachel', checked_in: true },
              { id: '849', name: 'Jonathan Chong', username: 'jonathan', checked_in: false },
            ],
          };
        }
        if (String(url).includes('/api/events')) {
          return {
            ok: true,
            json: async () => [
              { id: 10, title: 'Sunday Celebration Service', date: futureDate },
            ],
          };
        }
        if (String(url).includes('/api/users')) {
          return {
            ok: true,
            json: async () => [
              { id: '1', name: 'Rachel Lim', username: 'rachel' },
              { id: '849', name: 'Jonathan Chong', username: 'jonathan' },
              { id: '900', name: 'Marcus Lee', username: 'marcus' },
            ],
          };
        }
        return { ok: true, json: async () => [] };
      });
    };

    it('loads live attendance, checks in via QR payload, rejects wrong event, and supports manual fallback', async () => {
      const user = userEvent.setup();
      setupScannerMocks();

      render(
        <MemoryRouter initialEntries={['/studio/scanner']}>
          <StudioQrScanner token="admin-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('1 / 2');
      });
      expect(screen.getByText('50% Checked In')).toBeInTheDocument();

      const input = screen.getByPlaceholderText(/Manual fallback/i);

      // 1. Wrong event QR payload
      await user.type(input, 'PS:999:849{enter}');
      expect(screen.getByRole('status')).toHaveTextContent(/different event/i);

      // 2. Valid QR payload for event 10
      await user.clear(input);
      await user.type(input, 'PS:10:849{enter}');

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('2 / 2');
      });
      expect(screen.getByText('100% Checked In')).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/Checked In: Jonathan Chong/i);

      // 3. Duplicate check-in shows already checked in
      await user.type(input, 'Rachel Lim{enter}');
      expect(screen.getByRole('status')).toHaveTextContent(/Already checked in: Rachel Lim/i);

      // 4. Walk-in manual fallback check-in
      await user.clear(input);
      await user.type(input, 'Marcus Lee{enter}');

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('3 / 3');
      });
      expect(screen.getByText('✓ Marcus Lee')).toBeInTheDocument();
      expect(screen.getByText('Manual')).toBeInTheDocument();
    });

    it('handles camera unavailability gracefully while keeping manual check-in usable', async () => {
      const user = userEvent.setup();
      setupScannerMocks();

      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: vi.fn().mockRejectedValue(new Error('Permission denied')),
        },
        configurable: true,
      });

      render(
        <MemoryRouter initialEntries={['/studio/scanner']}>
          <StudioQrScanner token="admin-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('1 / 2');
      });

      await user.click(screen.getByRole('button', { name: 'Start Camera' }));

      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent(/Camera unavailable/i);
      });
      expect(screen.getByPlaceholderText(/Manual fallback/i)).toBeEnabled();
    });
  });
});
