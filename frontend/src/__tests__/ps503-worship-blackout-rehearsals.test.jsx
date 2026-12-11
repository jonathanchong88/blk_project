import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import Profile from '../components/Profile';
import WorshipServicePlanner from '../components/WorshipServicePlanner';
import Home from '../components/Home';

vi.mock('../hooks/usePushNotifications', () => ({
  usePushNotifications: () => ({
    permission: 'default',
    isSubscribed: false,
    pushStatus: 'idle',
    pushError: null,
    subscribeToPush: vi.fn(),
    unsubscribeFromPush: vi.fn(),
  }),
}));

describe('PS-503: Worship Blackout Dates & Multi-Slot Rehearsal Scheduler', () => {
  const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const futureDateStr = futureDate.slice(0, 10);

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });

  it('allows worship members to add and remove blackout dates in Profile', async () => {
    const user = userEvent.setup();
    let postBody = null;
    let deletedId = null;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/profile')) {
        return {
          ok: true,
          json: async () => ({
            id: 'u1',
            name: 'Jonathan',
            email: 'jon@example.com',
            role: 'member',
            upcoming_rsvps: [],
            attendance_history: [],
          }),
        };
      }
      if (u.includes('/api/worship/blackout') && opts?.method === 'POST') {
        postBody = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({ id: 'bo-1', ...postBody }),
        };
      }
      if (u.includes('/api/worship/blackout') && opts?.method === 'DELETE') {
        deletedId = 'bo-1';
        return { ok: true, json: async () => ({ deleted: true }) };
      }
      if (u.includes('/api/worship/blackout')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <Profile token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    const startInput = await screen.findByLabelText('Start Date');
    const endInput = screen.getByLabelText('End Date');
    const reasonInput = screen.getByLabelText('Reason (Optional)');

    await user.type(startInput, futureDateStr);
    await user.type(endInput, futureDateStr);
    await user.type(reasonInput, 'Family trip');
    await user.click(screen.getByRole('button', { name: 'Add Blackout' }));

    await waitFor(() => {
      expect(postBody).toEqual({
        start_date: futureDateStr,
        end_date: futureDateStr,
        reason: 'Family trip',
      });
      expect(screen.getByTestId('blackout-item-bo-1')).toHaveTextContent('Family trip');
    });

    await user.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => {
      expect(deletedId).toBe('bo-1');
      expect(screen.queryByTestId('blackout-item-bo-1')).not.toBeInTheDocument();
    });
  });

  it('shows Unavailable / Blackout warning in WorshipServicePlanner and manages multiple rehearsal slots', async () => {
    const user = userEvent.setup();
    let slotCounter = 0;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/events/55')) {
        return {
          ok: true,
          json: async () => ({ id: 55, title: 'Sunday Service', date: futureDate }),
        };
      }
      if (u.includes('/api/worship/events/55')) {
        return { ok: true, json: async () => ({}) };
      }
      if (u.includes('/api/events/setlist')) {
        return { ok: true, json: async () => [] };
      }
      if (u.includes('/api/worship/schedule')) {
        return { ok: true, json: async () => [] };
      }
      if (u.includes('/api/songs')) {
        return { ok: true, json: async () => [] };
      }
      if (u.includes('/api/worship/roles')) {
        return { ok: true, json: async () => [{ id: 1, name: 'Keyboard' }] };
      }
      if (u.includes('/api/worship/team')) {
        return {
          ok: true,
          json: async () => [{ id: 7, name: 'David Tan', email: 'david@example.com' }],
        };
      }
      if (u.includes('/api/worship/blackout')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 'bo-7',
              member_id: 7,
              member_email: 'david@example.com',
              start_date: futureDateStr,
              end_date: futureDateStr,
              reason: 'Out of town',
            },
          ],
        };
      }
      if (u.includes('/api/worship/rehearsals') && opts?.method === 'POST') {
        slotCounter += 1;
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({ id: `reh-${slotCounter}`, ...body }),
        };
      }
      if (u.includes('/api/worship/rehearsals') && opts?.method === 'DELETE') {
        return { ok: true, json: async () => ({ deleted: true }) };
      }
      if (u.includes('/api/worship/rehearsals')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/studio/worship/planner/55']}>
        <Routes>
          <Route
            path="/studio/worship/planner/:id"
            element={<WorshipServicePlanner token="tok" BASE_URL="http://localhost:5001" />}
          />
        </Routes>
      </MemoryRouter>
    );

    // Add 2 rehearsal slots
    const dateInput = await screen.findByLabelText('Date');
    await user.type(dateInput, futureDateStr);
    await user.type(screen.getByLabelText('Start'), '19:00');
    await user.type(screen.getByLabelText('Location'), 'Main Sanctuary');
    await user.click(screen.getByRole('button', { name: /\+ Add Rehearsal Slot/i }));

    await waitFor(() => {
      expect(screen.getByTestId('rehearsal-slot-reh-1')).toHaveTextContent('Main Sanctuary');
    });

    await user.type(screen.getByLabelText('Date'), futureDateStr);
    await user.type(screen.getByLabelText('Location'), 'Room B');
    await user.click(screen.getByRole('button', { name: /\+ Add Rehearsal Slot/i }));

    await waitFor(() => {
      expect(screen.getByTestId('rehearsal-slot-reh-2')).toHaveTextContent('Room B');
    });

    // Open Add Member modal and select David Tan -> see blackout conflict warning
    await user.click(screen.getByRole('button', { name: /\+ Add Member/i }));
    const selects = screen.getAllByRole('combobox');
    await user.selectOptions(selects[selects.length - 1], '7');

    await waitFor(() => {
      expect(screen.getByTestId('planner-blackout-warning')).toHaveTextContent('Unavailable / Blackout');
      expect(screen.getByTestId('planner-blackout-warning')).toHaveTextContent('Out of town');
    });
  });

  it('displays multi-slot rehearsal schedule on Client Home and supports zh translations', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/profile')) {
        return {
          ok: true,
          json: async () => ({ id: 'u1', name: 'Jonathan', email: 'jon@example.com', role: 'member' }),
        };
      }
      if (u.includes('/api/worship/schedule')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 10,
              event_id: 55,
              rsvp_status: 'pending',
              role: { id: 1, name: 'Vocals' },
              member: { id: 1, name: 'Jonathan', email: 'jon@example.com' },
            },
          ],
        };
      }
      if (u.includes('/api/events')) {
        return {
          ok: true,
          json: async () => [{ id: 55, title: 'Sunday Service', date: futureDate }],
        };
      }
      if (u.includes('/api/worship/rehearsals')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 'reh-1',
              event_id: 55,
              rehearsal_date: futureDateStr,
              start_time: '19:30',
              end_time: '21:00',
              location: 'Main Sanctuary',
            },
          ],
        };
      }
      return { ok: true, json: async () => [] };
    });

    const { rerender } = render(
      <MemoryRouter>
        <Home token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('home-rehearsal-slots-55')).toHaveTextContent('Main Sanctuary');
      expect(screen.getByTestId('home-rehearsal-slots-55')).toHaveTextContent('19:30–21:00');
    });

    await i18n.changeLanguage('zh');
    rerender(
      <MemoryRouter>
        <Home token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    expect(screen.getByTestId('home-rehearsal-slots-55')).toHaveTextContent('彩排');
  });
});
