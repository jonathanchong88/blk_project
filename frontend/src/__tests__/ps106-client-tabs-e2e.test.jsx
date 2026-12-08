import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import Activities from '../components/Activities';
import App from '../App';
import Events from '../components/Events';
import StudioQrScanner from '../components/StudioQrScanner';
import { encodeQrPayload } from '../utils/qrPass';

vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      signOut: vi.fn().mockResolvedValue({}),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

vi.mock('qrcode', () => ({
  default: {
    toDataURL: () => Promise.resolve('data:image/png;base64,MOCK_QR_DATA'),
  },
}));

vi.mock('../components/Home', () => ({
  default: () => <div data-testid="tab-home">Home Tab</div>,
}));
vi.mock('../components/TeachingHub', () => ({
  default: () => <div data-testid="tab-teaching">Teaching Tab</div>,
}));
vi.mock('../components/Salvation', () => ({
  default: () => <div data-testid="tab-connect">Connect Tab</div>,
}));

describe('PS-106: Wire Remaining Client Tabs + Gallery Gating + E2E Flow', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('Activities / Gallery Role-Gating', () => {
    const mockGalleryFetch = () => {
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({
          images: [{ name: 'photo1.jpg', url: '/api/image?id=1', createdAt: '2026-12-01T10:00:00Z' }],
          total: 1,
          totalPages: 1,
        }),
      });
    };

    it('hides Upload and Delete buttons for logged-out users and regular members', async () => {
      mockGalleryFetch();

      const { rerender } = render(<Activities token={null} BASE_URL="" userRole={null} />);
      await waitFor(() => {
        expect(screen.getByAltText('photo1.jpg')).toBeInTheDocument();
      });
      expect(screen.queryByRole('button', { name: /Upload/i })).not.toBeInTheDocument();
      expect(screen.queryByTitle('Delete')).not.toBeInTheDocument();

      rerender(<Activities token="member-jwt" BASE_URL="" userRole="member" />);
      await waitFor(() => {
        expect(screen.getByAltText('photo1.jpg')).toBeInTheDocument();
      });
      expect(screen.queryByRole('button', { name: /Upload/i })).not.toBeInTheDocument();
      expect(screen.queryByTitle('Delete')).not.toBeInTheDocument();
    });

    it('shows Upload and Delete buttons for approved admin users', async () => {
      mockGalleryFetch();

      render(<Activities token="admin-jwt" BASE_URL="" userRole="admin" />);
      await waitFor(() => {
        expect(screen.getByAltText('photo1.jpg')).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /Upload/i })).toBeInTheDocument();
      expect(screen.getByTitle('Delete')).toBeInTheDocument();
    });
  });

  describe('5-Tab Client PWA Navigation', () => {
    it('navigates cleanly across Home, Events, Teaching, Gallery, and Connect tabs', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
        if (String(url).includes('/api/gallery')) {
          return { ok: true, json: async () => ({ images: [], total: 0, totalPages: 1 }) };
        }
        return { ok: true, json: async () => [] };
      });

      render(
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      );

      expect(screen.getByTestId('tab-home')).toBeInTheDocument();

      await user.click(screen.getByRole('link', { name: 'Events' }));
      expect(screen.getByRole('tab', { name: /Upcoming/i })).toBeInTheDocument();

      await user.click(screen.getByRole('link', { name: 'Teaching' }));
      expect(screen.getByTestId('tab-teaching')).toBeInTheDocument();

      await user.click(screen.getByRole('link', { name: 'Gallery' }));
      await waitFor(() => {
        expect(screen.getByText('Activities')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('link', { name: 'Connect' }));
      expect(screen.getByTestId('tab-connect')).toBeInTheDocument();
    });
  });

  describe('E2E: Member 1-Tap RSVP -> QR Pass -> Studio Scanner Check-In', () => {
    it('completes RSVP on Events and checks in that same payload in StudioQrScanner', async () => {
      const user = userEvent.setup();
      const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      let isAttending = false;
      let checkedIn = false;

      vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        const u = String(url);
        if (u.includes('/api/profile')) {
          return {
            ok: true,
            json: async () => ({ id: 849, full_name: 'Jonathan Chong', role: 'member' }),
          };
        }
        if (u.includes('/api/events/checkin') && opts?.method === 'POST') {
          checkedIn = true;
          return {
            ok: true,
            json: async () => ({
              success: true,
              attendee: { id: 849, name: 'Jonathan Chong', checked_in: true },
            }),
          };
        }
        if (u.includes('/api/events/checkin')) {
          return {
            ok: true,
            json: async () =>
              isAttending
                ? [{ id: 849, name: 'Jonathan Chong', username: 'jonathan', checked_in: checkedIn }]
                : [],
          };
        }
        if (u.includes('/api/events')) {
          return {
            ok: true,
            json: async () => [
              {
                id: 77,
                title: 'Sunday Celebration Service',
                date: futureDate,
                location: 'Main Sanctuary',
                likes_count: 0,
                attendees_count: isAttending ? 1 : 0,
                is_attending: isAttending,
                checked_in: checkedIn,
              },
            ],
          };
        }
        if (u.includes('/api/attendees') && opts?.method === 'POST') {
          isAttending = true;
          return { ok: true, json: async () => ({ attending: true }) };
        }
        return { ok: true, json: async () => [] };
      });

      // Step 1: Member RSVPs on /events and opens QR Pass modal
      const { unmount } = render(
        <MemoryRouter initialEntries={['/events']}>
          <Events token="member-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Sunday Celebration Service')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: '1-Tap RSVP' }));
      const dialog = await screen.findByRole('dialog', { name: 'PWA CHECK-IN PASS' });
      expect(dialog).toBeInTheDocument();
      expect(screen.getAllByText('BLK-2026-0849').length).toBeGreaterThanOrEqual(1);
      unmount();

      // Step 2: Usher scans that member's QR payload in /studio/scanner
      render(
        <MemoryRouter initialEntries={['/studio/scanner']}>
          <StudioQrScanner token="admin-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('0 / 1');
      });

      const qrPayload = encodeQrPayload(77, 849);
      const scannerInput = screen.getByPlaceholderText(/Manual fallback/i);
      await user.type(scannerInput, `${qrPayload}{enter}`);

      await waitFor(() => {
        expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('1 / 1');
      });
      expect(screen.getByRole('status')).toHaveTextContent(/Checked In: Jonathan Chong/i);
    });
  });
});
