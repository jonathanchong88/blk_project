import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import WorshipServicePlanner from '../components/WorshipServicePlanner';
import Home from '../components/Home';
import ProtectedRoute from '../components/ProtectedRoute';

const futureEventDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
const futureRehearsalDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

const mockEvent = {
  id: 1,
  title: 'Sunday Celebration Service',
  date: futureEventDate,
  location: 'Main Sanctuary, LCMS Balakong',
};

const mockDetails = {
  event_id: 1,
  rehearsal_date: futureRehearsalDate,
  worship_leader_id: 10,
  rehearsal_notes: 'Acoustic starts solo on Verse 1 of Goodness of God.',
};

const mockSchedule = [
  {
    id: 101,
    event_id: 1,
    rsvp_status: 'confirmed',
    role: { id: 1, name: 'Worship Leader' },
    member: { id: 10, name: 'Rachel Lim', email: 'rachel@church.org' },
  },
  {
    id: 102,
    event_id: 1,
    rsvp_status: 'pending',
    role: { id: 2, name: 'Acoustic Guitar' },
    member: { id: 11, name: 'Jonathan Chong', email: 'jonathan@church.org' },
  },
  {
    id: 103,
    event_id: 1,
    rsvp_status: 'declined',
    role: { id: 3, name: 'Drums' },
    member: { id: 12, name: 'Marcus Lee', email: 'marcus@church.org' },
  },
];

const mockSetlist = [
  {
    id: 201,
    sequence_number: 1,
    key_note: 'A',
    song: {
      id: 301,
      title: 'Goodness of God',
      author: 'Bethel Music',
      bpm: 63,
      music_sheet_url: 'https://example.com/goodness-of-god.pdf',
    },
  },
  {
    id: 202,
    sequence_number: 2,
    key_note: 'E',
    song: {
      id: 302,
      title: 'Way Maker',
      author: 'Sinach',
      bpm: 68,
      music_sheet_url: '',
    },
  },
];

describe('PS-203: Worship & Rehearsal Planner + Serving RSVP', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('fetches /api/worship/events/:id, renders 02b roster RSVP pills, setlist, PDF Chords, and rehearsal notes', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (url.includes('/api/events/1')) {
        return { ok: true, json: async () => mockEvent };
      }
      if (url.includes('/api/worship/events/1')) {
        return { ok: true, json: async () => mockDetails };
      }
      if (url.includes('/api/events/setlist')) {
        return { ok: true, json: async () => mockSetlist };
      }
      if (url.includes('/api/worship/schedule')) {
        return { ok: true, json: async () => mockSchedule };
      }
      if (url.includes('/api/songs')) {
        return { ok: true, json: async () => [] };
      }
      if (url.includes('/api/worship/team')) {
        return { ok: true, json: async () => [] };
      }
      if (url.includes('/api/worship/roles')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: true, json: async () => ({}) };
    });

    render(
      <MemoryRouter initialEntries={['/studio/worship/planner/1']}>
        <Routes>
          <Route
            path="/studio/worship/planner/:id"
            element={<WorshipServicePlanner token="admin-jwt" BASE_URL="" />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Worship & Rehearsal Planner')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/worship/events/1', expect.any(Object));
    expect(screen.getByTestId('roster-confirmed-count')).toHaveTextContent('1/3 Confirmed');
    expect(screen.getByText('Confirmed ✓')).toBeInTheDocument();
    expect(screen.getByText('Pending RSVP')).toBeInTheDocument();
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('Goodness of God')).toBeInTheDocument();
    expect(screen.getByText('Key: A')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'PDF Chords' })).toHaveAttribute(
      'href',
      'https://example.com/goodness-of-god.pdf'
    );
    expect(
      screen.getByDisplayValue('Acoustic starts solo on Verse 1 of Goodness of God.')
    ).toBeInTheDocument();
  });

  it('saves rehearsal notes and sends team push notification from planner header', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (url.includes('/api/events/1')) {
        return { ok: true, json: async () => mockEvent };
      }
      if (url.includes('/api/worship/events/1') && (!opts || opts.method !== 'POST')) {
        return { ok: true, json: async () => mockDetails };
      }
      if (url.includes('/api/worship/events/1') && opts?.method === 'POST') {
        return { ok: true, json: async () => ({ ...mockDetails, rehearsal_notes: 'Updated notes' }) };
      }
      if (url.includes('/api/notifications/send') && opts?.method === 'POST') {
        return { ok: true, json: async () => ({ sent: 3, failed: 0, pruned: 0 }) };
      }
      if (url.includes('/api/events/setlist')) {
        return { ok: true, json: async () => mockSetlist };
      }
      if (url.includes('/api/worship/schedule')) {
        return { ok: true, json: async () => mockSchedule };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/studio/worship/planner/1']}>
        <Routes>
          <Route
            path="/studio/worship/planner/:id"
            element={<WorshipServicePlanner token="admin-jwt" BASE_URL="" />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save Plan' })).toBeInTheDocument();
    });

    const notesBox = screen.getByRole('textbox', {
      name: 'Rehearsal Notes (Synced to Client PWA)',
    });
    await user.clear(notesBox);
    await user.type(notesBox, 'Updated rehearsal cue');
    await user.click(screen.getByRole('button', { name: 'Save Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Worship plan & rehearsal notes saved!')).toBeInTheDocument();
    });

    const saveCall = fetchMock.mock.calls.find(
      ([u, o]) => u === '/api/worship/events/1' && o?.method === 'POST'
    );
    expect(saveCall).toBeTruthy();
    expect(JSON.parse(saveCall[1].body)).toMatchObject({
      rehearsal_notes: 'Updated rehearsal cue',
    });

    await user.click(screen.getByRole('button', { name: 'Notify Team via Push' }));

    await waitFor(() => {
      expect(
        screen.getByText('Push notification sent to 3 subscribed team device(s).')
      ).toBeInTheDocument();
    });

    const pushCall = fetchMock.mock.calls.find(([u]) => u === '/api/notifications/send');
    expect(pushCall).toBeTruthy();
    expect(JSON.parse(pushCall[1].body)).toMatchObject({
      audience: 'worship',
      event_id: '1',
    });
  });

  it('wires Client Home Serving RSVP (Confirm Serving / Decline) and displays synced rehearsal notes', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (url === '/api/events') {
        return { ok: true, json: async () => [mockEvent] };
      }
      if (url === '/api/news') {
        return { ok: true, json: async () => [] };
      }
      if (url === '/api/profile') {
        return {
          ok: true,
          json: async () => ({ id: 11, name: 'Jonathan Chong', email: 'jonathan@church.org' }),
        };
      }
      if (url === '/api/worship/schedule' && (!opts || opts.method !== 'PUT')) {
        return { ok: true, json: async () => mockSchedule };
      }
      if (url === '/api/worship/events/1') {
        return { ok: true, json: async () => mockDetails };
      }
      if (url === '/api/worship/schedule' && opts?.method === 'PUT') {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({ ...mockSchedule[1], rsvp_status: body.rsvp_status }),
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Home token="member-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('My Worship Schedule')).toBeInTheDocument();
      expect(screen.getByText('Acoustic Guitar')).toBeInTheDocument();
    });
    expect(screen.getByText('Awaiting RSVP')).toBeInTheDocument();
    expect(
      screen.getByText(/Acoustic starts solo on Verse 1 of Goodness of God\./)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirm Serving/i }));

    await waitFor(() => {
      expect(screen.getByText('Confirmed ✓')).toBeInTheDocument();
    });

    const putCall = fetchMock.mock.calls.find(
      ([u, o]) => u === '/api/worship/schedule' && o?.method === 'PUT'
    );
    expect(putCall).toBeTruthy();
    expect(JSON.parse(putCall[1].body)).toEqual({ id: 102, rsvp_status: 'confirmed' });
  });

  it('redirects non-studio member away from /studio/worship/planner/:id', () => {
    render(
      <MemoryRouter initialEntries={['/studio/worship/planner/1']}>
        <Routes>
          <Route path="/" element={<div>Client Home</div>} />
          <Route
            path="/studio/worship/planner/:id"
            element={
              <ProtectedRoute
                token="member-jwt"
                userRole="member"
                isApproved={true}
                profileLoading={false}
                allowedRoles={['admin', 'editor', 'developer']}
              >
                <div>Studio Planner</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Client Home')).toBeInTheDocument();
    expect(screen.queryByText('Studio Planner')).not.toBeInTheDocument();
  });
});
