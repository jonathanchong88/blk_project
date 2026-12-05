import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  isSafeExternalUrl,
  getTeachingResourceSummary,
} from '../utils/mediaUrls';
import TeachingHub from '../components/TeachingHub';
import StudioCmsManager from '../components/StudioCmsManager';

vi.mock('../components/SongList', () => ({
  default: () => <div data-testid="song-list-view">All Worship Songs</div>,
}));
vi.mock('../components/WelcomeManager', () => ({
  default: () => <div data-testid="welcome-manager-view">Welcome Manager</div>,
}));

describe('PS-103: Teaching Hub & Studio Content CMS', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('mediaUrls utilities', () => {
    it('extracts YouTube video IDs across watch, youtu.be, and embed formats', () => {
      expect(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
      expect(extractYouTubeId('https://youtu.be/powerStation06')).toBe('powerStation06');
      expect(extractYouTubeId('https://www.youtube.com/embed/abcDEF_1234')).toBe('abcDEF_1234');
      expect(getYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0'
      );
      expect(extractYouTubeId('https://example.com/video')).toBeNull();
      expect(extractYouTubeId('not a url')).toBeNull();
    });

    it('validates safe external URLs and blocks javascript: URIs', () => {
      expect(isSafeExternalUrl('https://drive.google.com/file/d/study-romans8-pdf')).toBe(true);
      expect(isSafeExternalUrl('http://localhost:3000/guide.pdf')).toBe(true);
      expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeExternalUrl('')).toBe(false);
    });

    it('builds teaching resource summary badges', () => {
      expect(
        getTeachingResourceSummary({
          youtube_url: 'https://youtu.be/abc12345',
          pdf_url: 'https://drive.google.com/file/d/1',
          linked_event_id: '10',
        })
      ).toBe('YouTube + PDF + Setlist');
      expect(getTeachingResourceSummary({ youtube_url: 'https://youtu.be/abc12345' })).toBe('YouTube');
      expect(getTeachingResourceSummary({})).toBe('Notes Only');
    });
  });

  describe('TeachingHub client view', () => {
    const sampleTeaching = {
      id: 'tch_1',
      title: 'Walking in Unshakeable Hope',
      speaker: 'Ps. Daniel Tan',
      duration: '42:18',
      youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
      pdf_url: 'https://drive.google.com/file/d/study-romans8-pdf',
      linked_event_id: '10',
      notes: '1. Hope is anchored in God’s promise (Rom 8:28).',
      status: 'published',
    };

    it('renders YouTube sermon card, Drive PDF link, notes, linked setlist, and plays iframe on click', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
        if (String(url).includes('/api/teachings')) {
          return { ok: true, json: async () => [sampleTeaching] };
        }
        if (String(url).includes('/api/events/setlist')) {
          return {
            ok: true,
            json: async () => [
              { id: 1, key_note: 'A', song: { id: 55, title: 'Goodness of God' } },
              { id: 2, key_note: 'G', song: { id: 56, title: '恩典之路 (Path of Grace)' } },
            ],
          };
        }
        if (String(url).includes('/api/songs')) {
          return { ok: true, json: async () => [] };
        }
        return { ok: true, json: async () => [] };
      });

      render(
        <MemoryRouter initialEntries={['/teaching']}>
          <TeachingHub token={null} BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Walking in Unshakeable Hope/)).toBeInTheDocument();
      });

      expect(screen.getByText('YOUTUBE • 42:18')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Open PDF' })).toHaveAttribute(
        'href',
        'https://drive.google.com/file/d/study-romans8-pdf'
      );
      expect(screen.getByText(/Hope is anchored in God’s promise/)).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText('Goodness of God')).toBeInTheDocument();
      });
      expect(screen.getByText('Key: A')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Goodness of God/i })).toHaveAttribute(
        'href',
        '/worship/songs/55'
      );

      // Click play to reveal YouTube iframe
      await user.click(screen.getByRole('button', { name: 'Play sermon video' }));
      const iframe = screen.getByTitle('Walking in Unshakeable Hope');
      expect(iframe).toHaveAttribute(
        'src',
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0'
      );

      // Switch to All Songs tab
      await user.click(screen.getByRole('tab', { name: 'All Songs' }));
      expect(screen.getByTestId('song-list-view')).toBeInTheDocument();
    });

    it('renders empty state cleanly when no teachings are published', async () => {
      vi.spyOn(window, 'fetch').mockResolvedValue({ ok: true, json: async () => [] });

      render(
        <MemoryRouter initialEntries={['/teaching']}>
          <TeachingHub token={null} BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/No published teachings yet/i)).toBeInTheDocument();
      });
    });
  });

  describe('StudioCmsManager view', () => {
    it('displays 3 CMS tabs, loads drafts & published teachings, and saves/publishes via API', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        if (String(url).includes('/api/teachings') && opts?.method === 'POST') {
          const body = JSON.parse(opts.body);
          return {
            ok: true,
            json: async () => ({ ...body, id: 'tch_new_1' }),
          };
        }
        if (String(url).includes('/api/teachings') && opts?.method === 'PUT') {
          const body = JSON.parse(opts.body);
          return {
            ok: true,
            json: async () => body,
          };
        }
        if (String(url).includes('/api/teachings')) {
          return {
            ok: true,
            json: async () => [
              {
                id: 'tch_1',
                title: 'Anchored in Grace',
                speaker: 'Ps. Daniel Tan',
                sermon_date: '2026-11-15',
                youtube_url: 'https://youtu.be/abc12345',
                pdf_url: 'https://drive.google.com/file/d/1',
                status: 'draft',
              },
            ],
          };
        }
        if (String(url).includes('/api/events')) {
          return {
            ok: true,
            json: async () => [{ id: 10, title: 'Sunday Celebration — Dec 6' }],
          };
        }
        if (String(url).includes('/api/news')) {
          return {
            ok: true,
            json: async () => [{ id: 1, title: 'December Food Bank Drive' }],
          };
        }
        if (String(url).includes('/api/gallery')) {
          return { ok: true, json: async () => ({ total: 12, images: [] }) };
        }
        return { ok: true, json: async () => [] };
      });

      render(
        <MemoryRouter initialEntries={['/studio/cms']}>
          <StudioCmsManager token="admin-jwt" BASE_URL="" />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Anchored in Grace')).toBeInTheDocument();
      });

      expect(screen.getByRole('tab', { name: 'Teaching & Sermons (1)' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'News & Notices (1)' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Google Drive Albums (12)' })).toBeInTheDocument();
      expect(screen.getByText('Draft')).toBeInTheDocument();
      expect(screen.getByText('YouTube + PDF')).toBeInTheDocument();

      // Create & publish a new teaching
      await user.type(screen.getByLabelText(/Title/i), 'Walking in Unshakeable Hope');
      await user.type(screen.getByLabelText(/YouTube Video URL/i), 'https://youtu.be/dQw4w9WgXcQ');
      await user.click(screen.getByRole('button', { name: 'Publish to Client PWA' }));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/teachings',
          expect.objectContaining({ method: 'POST' })
        );
      });
      expect(screen.getByRole('status')).toHaveTextContent('Published to Client PWA!');

      // Select existing draft and save update via PUT
      await user.click(screen.getByText('Anchored in Grace'));
      expect(screen.getByLabelText(/Title/i)).toHaveValue('Anchored in Grace');
      await user.click(screen.getByRole('button', { name: 'Save Draft' }));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/teachings',
          expect.objectContaining({ method: 'PUT' })
        );
      });
      expect(screen.getByRole('status')).toHaveTextContent('Draft saved.');
    });
  });
});
