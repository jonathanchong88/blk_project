import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { parseQrPayload } from '../utils/qrPass';
import QrCheckInPass from '../components/QrCheckInPass';
import Events from '../components/Events';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: () => Promise.resolve('data:image/png;base64,MOCK_QR_DATA'),
  },
}));

describe('PS-103: Events 1-Tap RSVP + Member QR Pass Modal', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('parses both PS:<eventId>:<userId> and JSON { event_id, user_id } payloads', () => {
    expect(parseQrPayload('PS:42:849')).toEqual({ eventId: '42', userId: '849' });
    expect(parseQrPayload('{"event_id":42,"user_id":849}')).toEqual({
      eventId: '42',
      userId: '849',
    });
    expect(parseQrPayload('{"event_id":null,"user_id":849}')).toBeNull();
    expect(parseQrPayload('{broken json}')).toBeNull();
  });

  it('displays formatted event date/time on QrCheckInPass', () => {
    render(
      <QrCheckInPass
        eventId={10}
        eventTitle="Christmas Eve Service"
        eventDate="2026-12-24T19:30:00Z"
        userId={849}
        memberName="Jonathan Chong"
        memberRole="member"
      />
    );

    expect(screen.getByText('Christmas Eve Service')).toBeInTheDocument();
    expect(screen.getByTestId('qr-pass-event-date')).toHaveTextContent(/2026/);
  });

  it('opens QR Check-In Pass Modal immediately on 1-Tap RSVP and allows opening pass for any RSVP event', async () => {
    const user = userEvent.setup();
    const futureDate1 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const futureDate2 = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString();

    const sampleEvents = [
      {
        id: 201,
        title: 'Sunday Celebration Service',
        date: futureDate1,
        location: 'Main Sanctuary',
        likes_count: 2,
        attendees_count: 10,
        is_attending: true,
        checked_in: false,
      },
      {
        id: 202,
        title: 'Youth Worship Night',
        date: futureDate2,
        location: 'Youth Hall',
        likes_count: 5,
        attendees_count: 8,
        is_attending: false,
        checked_in: false,
      },
    ];

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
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
      expect(screen.getByText('Youth Worship Night')).toBeInTheDocument();
    });

    // Click 1-Tap RSVP on the 2nd event -> modal should open immediately for Youth Worship Night
    await user.click(screen.getByRole('button', { name: '1-Tap RSVP' }));

    const dialog = await screen.findByRole('dialog', { name: 'PWA CHECK-IN PASS' });
    expect(within(dialog).getByText('Youth Worship Night')).toBeInTheDocument();
    expect(within(dialog).getByText('Jonathan Chong • Member')).toBeInTheDocument();

    // Close modal via Escape key
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Reopen modal via the QR Pass button on the 1st RSVP'd event
    const qrButtons = screen.getAllByRole('button', { name: 'QR Pass' });
    expect(qrButtons.length).toBe(2);
    await user.click(qrButtons[0]);

    const reopened = await screen.findByRole('dialog', { name: 'PWA CHECK-IN PASS' });
    expect(within(reopened).getByText('Sunday Celebration Service')).toBeInTheDocument();

    // Close modal via close button
    await user.click(within(reopened).getByRole('button', { name: 'Close QR Pass' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
