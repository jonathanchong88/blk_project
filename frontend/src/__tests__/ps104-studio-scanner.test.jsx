import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import StudioQrScanner from '../components/StudioQrScanner';

describe('PS-104: Studio Browser QR Check-In Scanner', () => {
  const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

  const setupMocks = () => {
    return vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).includes('/api/events/checkin') && opts?.method === 'POST') {
        const body = JSON.parse(opts.body);
        const nameMap = {
          '849': 'Jonathan Chong',
          '901': 'Emily Tan',
          '902': 'Grace Tan',
        };
        return {
          ok: true,
          json: async () => ({
            success: true,
            attendee: {
              id: body.user_id,
              name: nameMap[String(body.user_id)] || 'Member',
              checked_in: true,
            },
          }),
        };
      }
      if (String(url).includes('/api/events/checkin')) {
        return {
          ok: true,
          json: async () => [
            { id: '901', name: 'Emily Tan', username: 'emily', checked_in: false },
            { id: '902', name: 'Grace Tan', username: 'grace', checked_in: true },
          ],
        };
      }
      if (String(url).includes('/api/events')) {
        return {
          ok: true,
          json: async () => [{ id: 10, title: 'Sunday Celebration Service', date: futureDate }],
        };
      }
      if (String(url).includes('/api/users')) {
        return {
          ok: true,
          json: async () => [
            { id: '849', name: 'Jonathan Chong', username: 'jonathan' },
            { id: '901', name: 'Emily Tan', username: 'emily' },
            { id: '902', name: 'Grace Tan', username: 'grace' },
          ],
        };
      }
      return { ok: true, json: async () => [] };
    });
  };

  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('configures video element with autoPlay, playsInline, and muted for Chrome & iOS Safari', () => {
    setupMocks();
    const { container } = render(
      <MemoryRouter initialEntries={['/studio/scanner']}>
        <StudioQrScanner token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    const video = container.querySelector('video');
    expect(video).toBeInTheDocument();
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('autoplay');
    expect(video.muted).toBe(true);
  });

  it('supports JSON { event_id, user_id } QR payload check-in and ignores duplicate check-in', async () => {
    const user = userEvent.setup();
    const fetchSpy = setupMocks();

    render(
      <MemoryRouter initialEntries={['/studio/scanner']}>
        <StudioQrScanner token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('1 / 2');
    });

    const input = screen.getByPlaceholderText(/Manual fallback/i);
    // Use fireEvent.change because userEvent treats '{' as a special key sequence
    fireEvent.change(input, { target: { value: '{"event_id":10,"user_id":"849"}' } });
    await user.type(input, '{enter}');

    await waitFor(() => {
      expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('2 / 3');
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Checked In: Jonathan Chong/i);

    const postCountBefore = fetchSpy.mock.calls.filter(
      ([u, o]) => String(u).includes('/api/events/checkin') && o?.method === 'POST'
    ).length;

    // Duplicate check-in for already checked-in member Grace Tan
    await user.type(input, 'Grace Tan{enter}');
    expect(screen.getByRole('status')).toHaveTextContent(/Already checked in: Grace Tan/i);

    const postCountAfter = fetchSpy.mock.calls.filter(
      ([u, o]) => String(u).includes('/api/events/checkin') && o?.method === 'POST'
    ).length;
    expect(postCountAfter).toBe(postCountBefore);
  });

  it('shows clickable manual search suggestions for partial names and checks in selected member', async () => {
    const user = userEvent.setup();
    setupMocks();

    render(
      <MemoryRouter initialEntries={['/studio/scanner']}>
        <StudioQrScanner token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('1 / 2');
    });

    const input = screen.getByPlaceholderText(/Manual fallback/i);
    await user.type(input, 'Tan');

    const listbox = screen.getByRole('listbox', { name: 'Member suggestions' });
    expect(listbox).toBeInTheDocument();

    const emilyOption = screen.getByRole('option', { name: /Emily Tan/i });
    await user.click(emilyOption);

    await waitFor(() => {
      expect(screen.getByTestId('attendance-ratio')).toHaveTextContent('2 / 2');
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Checked In: Emily Tan/i);
  });
});
