import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import CreateEvent from '../components/CreateEvent';
import StudioCmsManager from '../components/StudioCmsManager';

describe('PS-502: Studio Auto-Push Toggles', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });

  it('defaults Notify subscribers via Web Push to checked in CreateEvent and passes notify_subscribers flag', async () => {
    const user = userEvent.setup();
    const bodies = [];

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).endsWith('/api/events') && opts?.method === 'POST') {
        bodies.push(JSON.parse(opts.body));
        return { ok: true, json: async () => ({ id: 101 }) };
      }
      return { ok: true, json: async () => ({}) };
    });

    render(
      <MemoryRouter>
        <CreateEvent token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    const toggle = screen.getByLabelText('Notify subscribers via Web Push');
    expect(toggle).toBeChecked();

    await user.type(screen.getByPlaceholderText('Event Title'), 'Christmas Eve');
    const dateInput = document.querySelector('input[type="datetime-local"]');
    await user.type(dateInput, '2026-12-24T20:00');
    await user.click(toggle);
    expect(toggle).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(bodies.length).toBe(1);
      expect(bodies[0].notify_subscribers).toBe(false);
    });
  });

  it('defaults Notify subscribers via Web Push to checked in StudioCmsManager News tab and sends true on publish', async () => {
    const user = userEvent.setup();
    let newsPostBody = null;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/news') && opts?.method === 'POST') {
        newsPostBody = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ id: 202, ...newsPostBody }) };
      }
      if (u.includes('/api/news')) return { ok: true, json: async () => [] };
      if (u.includes('/api/events')) return { ok: true, json: async () => [] };
      if (u.includes('/api/gallery')) return { ok: true, json: async () => ({ items: [] }) };
      if (u.includes('/api/songs')) return { ok: true, json: async () => [] };
      if (u.includes('/api/welcome-entries')) return { ok: true, json: async () => [] };
      return { ok: true, json: async () => ({}) };
    });

    render(
      <MemoryRouter>
        <StudioCmsManager token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('tab', { name: /News/i }));

    const toggle = await screen.findByLabelText('Notify subscribers via Web Push');
    expect(toggle).toBeChecked();

    await user.type(screen.getByPlaceholderText('December Food Bank Drive'), 'New Year Prayer');
    await user.click(screen.getByRole('button', { name: 'Publish to Client PWA' }));

    await waitFor(() => {
      expect(newsPostBody).not.toBeNull();
      expect(newsPostBody.notify_subscribers).toBe(true);
      expect(newsPostBody.status).toBe('published');
    });
  });
});
