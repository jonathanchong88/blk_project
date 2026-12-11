import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import Events from '../components/Events';
import QrCheckInPass from '../components/QrCheckInPass';
import CreateEvent from '../components/CreateEvent';
import EditEvent from '../components/EditEvent';
import StudioQrScanner from '../components/StudioQrScanner';
import { buildAttendanceCsv } from '../utils/csvExport';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCK_QR'),
  },
}));

describe('PS-501: Event Capacity Limits & Guest / +1 Registration', () => {
  const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });

  it('displays capacity badges, clamps guest stepper 0-5, sends guest_count on RSVP, and handles waitlist', async () => {
    const user = userEvent.setup();
    let capturedRsvpBody = null;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/profile')) {
        return {
          ok: true,
          json: async () => ({ id: 'u1', name: 'Jonathan', role: 'member' }),
        };
      }
      if (u.includes('/api/likes')) {
        return { ok: true, json: async () => [] };
      }
      if (u.includes('/api/events')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 10,
              title: 'Youth Night',
              date: futureDate,
              location: 'LCMS Balakong',
              max_capacity: 20,
              registered_headcount: 8,
              remaining_seats: 12,
              is_full: false,
              attendees_count: 6,
              is_attending: false,
              guest_count: 0,
            },
            {
              id: 11,
              title: 'Worship Workshop',
              date: futureDate,
              location: 'Main Hall',
              max_capacity: 15,
              registered_headcount: 15,
              remaining_seats: 0,
              is_full: true,
              attendees_count: 15,
              is_attending: false,
              guest_count: 0,
            },
          ],
        };
      }
      if (u.includes('/api/attendees') && opts?.method === 'POST') {
        capturedRsvpBody = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({
            attending: true,
            guest_count: capturedRsvpBody.guest_count,
            registration_status: capturedRsvpBody.event_id === 11 ? 'waitlisted' : 'confirmed',
          }),
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <Events token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('capacity-badge-10')).toHaveTextContent('12 seats left');
      expect(screen.getByTestId('capacity-badge-11')).toHaveTextContent('Full — Join Waitlist');
    });

    // Increment guests on event 10 twice (0 -> 2)
    const plusButtons = screen.getAllByRole('button', { name: 'Increase guests' });
    await user.click(plusButtons[0]);
    await user.click(plusButtons[0]);
    expect(screen.getByTestId('guest-count-10')).toHaveTextContent('2');

    // Click 1-Tap RSVP for event 10
    await user.click(screen.getByRole('button', { name: '1-Tap RSVP' }));

    await waitFor(() => {
      expect(capturedRsvpBody).toEqual({ event_id: 10, guest_count: 2 });
    });

    // Event 10 remaining seats should drop by 3 (1 member + 2 guests: 12 -> 9)
    await waitFor(() => {
      expect(screen.getByTestId('capacity-badge-10')).toHaveTextContent('9 seats left');
    });

    // Click Join Waitlist for full event 11
    await user.click(screen.getByRole('button', { name: 'Join Waitlist' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Waitlisted' })).toBeInTheDocument();
    });
  });

  it('renders party size and waitlisted status on QrCheckInPass in EN and zh', async () => {
    const { rerender } = render(
      <QrCheckInPass
        eventId={10}
        eventTitle="Youth Night"
        eventDate={futureDate}
        userId="u1"
        memberName="Jonathan"
        memberRole="member"
        guestCount={2}
        registrationStatus="confirmed"
      />
    );

    expect(screen.getByTestId('qr-pass-party')).toHaveTextContent('Party of 3 (+2 guests)');

    await i18n.changeLanguage('zh');
    rerender(
      <QrCheckInPass
        eventId={10}
        eventTitle="Youth Night"
        eventDate={futureDate}
        userId="u1"
        memberName="Jonathan"
        memberRole="member"
        guestCount={2}
        registrationStatus="waitlisted"
      />
    );

    expect(screen.getByTestId('qr-pass-party')).toHaveTextContent('共 3 人（+2 位宾客）');
    expect(screen.getByText('候补中')).toBeInTheDocument();
  });

  it('submits max_capacity in CreateEvent and EditEvent', async () => {
    const user = userEvent.setup();
    let postBody = null;
    let putBody = null;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.endsWith('/api/events') && opts?.method === 'POST') {
        postBody = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ id: 99, ...postBody }) };
      }
      if (u.endsWith('/api/events/99') && (!opts?.method || opts.method === 'GET')) {
        return {
          ok: true,
          json: async () => ({
            id: 99,
            title: 'Prayer Night',
            date: futureDate,
            location: 'Sanctuary',
            description: 'Weekly prayer',
            max_capacity: 50,
          }),
        };
      }
      if (u.endsWith('/api/events/99') && opts?.method === 'PUT') {
        putBody = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ id: 99, ...putBody }) };
      }
      return { ok: true, json: async () => ({}) };
    });

    const { unmount } = render(
      <MemoryRouter>
        <CreateEvent token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText('Event Title'), 'Prayer Night');
    const dateInput = document.querySelector('input[type="datetime-local"]');
    await user.type(dateInput, '2026-12-20T19:30');
    await user.type(screen.getByLabelText('Max Capacity'), '50');
    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(postBody).not.toBeNull();
      expect(postBody.max_capacity).toBe(50);
    });

    unmount();

    render(
      <MemoryRouter initialEntries={['/studio/events/99/edit']}>
        <Routes>
          <Route
            path="/studio/events/:id/edit"
            element={<EditEvent token="tok" BASE_URL="http://localhost:5001" />}
          />
        </Routes>
      </MemoryRouter>
    );

    const editCapInput = await screen.findByLabelText('Max Capacity');
    expect(editCapInput).toHaveValue(50);
    await user.clear(editCapInput);
    await user.type(editCapInput, '80');
    await user.click(screen.getByRole('button', { name: 'Update Event' }));

    await waitFor(() => {
      expect(putBody).not.toBeNull();
      expect(putBody.max_capacity).toBe(80);
    });
  });

  it('tracks total headcount (members + guests) in StudioQrScanner and exports Guest Count & Registration Status in CSV', async () => {
    const sampleAttendees = [
      {
        id: 'u1',
        name: 'Emily Tan',
        username: 'emily',
        phone: '0123456789',
        checked_in: true,
        guest_count: 2,
        registration_status: 'confirmed',
      },
      {
        id: 'u2',
        name: 'Grace Lim',
        username: 'grace',
        phone: '0198765432',
        checked_in: false,
        guest_count: 1,
        registration_status: 'confirmed',
      },
      {
        id: 'u3',
        name: 'Waitlist Member',
        username: 'wl',
        checked_in: false,
        guest_count: 0,
        registration_status: 'waitlisted',
      },
    ];

    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/events/checkin')) {
        return { ok: true, json: async () => sampleAttendees };
      }
      if (u.includes('/api/events')) {
        return {
          ok: true,
          json: async () => [{ id: 10, title: 'Youth Night', date: futureDate }],
        };
      }
      if (u.includes('/api/users')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioQrScanner token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    // Confirmed headcount: u1 (1+2=3 checked in) + u2 (1+1=2 not arrived) = 3 / 5 (u3 waitlisted excluded)
    await waitFor(() => {
      expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('3 / 5');
      expect(screen.getByTestId('attendance-guests-breakdown')).toHaveTextContent('Includes 3 guests');
    });

    expect(screen.getByText('+2 guests')).toBeInTheDocument();
    expect(screen.getByText('Waitlisted')).toBeInTheDocument();

    const csv = buildAttendanceCsv({ title: 'Youth Night', date: futureDate }, sampleAttendees);
    expect(csv).toContain('"Guest Count"');
    expect(csv).toContain('"Registration Status"');
    expect(csv).toContain('"2","confirmed","Checked In"');
    expect(csv).toContain('"0","waitlisted","Not Arrived"');
  });
});
