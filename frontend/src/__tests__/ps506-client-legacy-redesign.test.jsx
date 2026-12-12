import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import EventDetail from '../components/EventDetail';
import News from '../components/News';
import WorshipBand from '../components/WorshipBand';

describe('PS-506: Client Detail & Sub-Pages Power Station Redesign', () => {
  const futureDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });

  it('contains zero legacy #007bff blue colors or alert() popups across redesigned components', () => {
    const files = [
      'EventDetail.jsx',
      'PastEvents.jsx',
      'News.jsx',
      'NewsDetail.jsx',
      'PastNews.jsx',
      'WorshipSchedule.jsx',
      'WorshipBand.jsx',
      'WorshipRoleDetail.jsx',
      'SalvationHero.jsx',
      'SalvationTeaching.jsx',
      'SalvationFAQ.jsx',
    ];

    for (const file of files) {
      const content = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components', file),
        'utf8'
      );
      expect(content, `${file} should not contain #007bff`).not.toMatch(/#007bff/i);
      expect(content, `${file} should not call alert()`).not.toMatch(/\balert\s*\(/);
    }
  });

  it('shows inline status banner instead of alert() when logged-out user taps RSVP on EventDetail', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/events/42')) {
        return {
          ok: true,
          json: async () => ({
            id: 42,
            title: 'Sunday Worship',
            date: futureDate,
            location: 'Main Sanctuary',
            description: 'Join us!',
            likes_count: 3,
          }),
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/events/42']}>
        <Routes>
          <Route
            path="/events/:id"
            element={<EventDetail token={null} BASE_URL="http://localhost:5001" />}
          />
        </Routes>
      </MemoryRouter>
    );

    const rsvpBtn = await screen.findByRole('button', { name: '1-Tap RSVP' });
    await user.click(rsvpBtn);

    await waitFor(() => {
      expect(screen.getByTestId('event-detail-banner')).toBeInTheDocument();
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('renders Power Station chip classes on News sort buttons and WorshipBand view toggles', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async () => ({
      ok: true,
      json: async () => [],
    }));

    const { unmount } = render(
      <MemoryRouter>
        <News token={null} BASE_URL="http://localhost:5001" userRole="member" />
      </MemoryRouter>
    );

    const dateSortBtn = await screen.findByRole('button', { name: /Date/i });
    expect(dateSortBtn.className).toContain('ps-chip-btn');
    unmount();

    render(
      <MemoryRouter>
        <WorshipBand token={null} BASE_URL="http://localhost:5001" userRole="member" />
      </MemoryRouter>
    );

    const rolesBtn = await screen.findByRole('button', { name: /Roles/i });
    expect(rolesBtn.className).toContain('ps-chip-btn');
  });
});
