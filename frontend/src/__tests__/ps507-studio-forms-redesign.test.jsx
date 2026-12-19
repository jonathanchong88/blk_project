import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import CreateEditNews from '../components/CreateEditNews';
import CreateEditSong from '../components/CreateEditSong';
import WelcomeManager from '../components/WelcomeManager';
import UserList from '../components/UserList';

describe('PS-507: Admin Studio CRUD Forms, Welcome Manager & UserList Redesign', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });

  it('contains zero legacy #007bff blue colors or alert() popups across all 7 refactored Studio components', () => {
    const files = [
      'CreateEvent.jsx',
      'EditEvent.jsx',
      'CreateEditNews.jsx',
      'CreateEditSong.jsx',
      'WelcomeManager.jsx',
      'EditWelcome.jsx',
      'UserList.jsx',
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

  it('shows inline validation banners without alert() in CreateEditNews and CreateEditSong', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    const { unmount } = render(
      <MemoryRouter>
        <CreateEditNews token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /Publish|Create/i }));
    expect(screen.getByTestId('news-form-banner')).toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
    unmount();

    render(
      <MemoryRouter>
        <CreateEditSong token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Create Song' }));
    expect(screen.getByTestId('song-form-banner')).toHaveTextContent('Song title is required');
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('renders Studio 10 Live Client PWA Preview in WelcomeManager and directory filter pills in UserList', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/welcome-entries')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 1,
              en_title: 'Sunday Service Hero Banner',
              en_text: 'Sundays at 10:00 AM',
              is_active: true,
            },
          ],
        };
      }
      if (u.includes('/api/users')) {
        return {
          ok: true,
          json: async () => [
            { id: 'u1', name: 'Joshua Lim', username: 'josh@powerstation.my', role: 'member', is_active: false },
            { id: 'u2', name: 'Grace Tan', username: 'grace@powerstation.my', role: 'editor', is_active: true },
          ],
        };
      }
      return { ok: true, json: async () => [] };
    });

    const { unmount } = render(
      <MemoryRouter>
        <WelcomeManager token="tok" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('welcome-live-preview')).toHaveTextContent('LIVE CLIENT PWA PREVIEW (/)');
      expect(screen.getByTestId('welcome-live-preview')).toHaveTextContent('Sunday Service Hero Banner');
    });
    unmount();

    render(
      <MemoryRouter>
        <UserList token="tok" BASE_URL="http://localhost:5001" userRole="admin" currentUserId="u2" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /All \(2\)/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Pending \(1\)/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Leaders \(1\)/i })).toBeInTheDocument();
    });
  });
});
