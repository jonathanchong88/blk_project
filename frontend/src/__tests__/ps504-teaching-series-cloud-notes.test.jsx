import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import TeachingHub from '../components/TeachingHub';
import StudioCmsManager from '../components/StudioCmsManager';

describe('PS-504: Teaching Series, Drive Study PDF Uploads & Cloud-Synced Sermon Notes', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('filters teachings by Series, resolves Drive /api/image PDF URL, and syncs notes & bookmarks to cloud', async () => {
    const user = userEvent.setup();
    const putBodies = [];

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/teachings/notes') && opts?.method === 'PUT') {
        putBodies.push(JSON.parse(opts.body));
        return { ok: true, json: async () => ({ synced: true }) };
      }
      if (u.includes('/api/teachings/notes')) {
        return {
          ok: true,
          json: async () => ({
            notes: { t1: 'Cloud-synced reflection' },
            bookmarks: ['t1'],
          }),
        };
      }
      if (u.includes('/api/teachings')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 't1',
              title: 'Walking in Hope',
              series_name: 'Hope Series',
              speaker: 'Ps. Daniel',
              pdf_url: '/api/image?id=drive123&download=1&name=study.pdf&type=application%2Fpdf',
              notes: 'Official outline',
              status: 'published',
            },
            {
              id: 't2',
              title: 'Power of Prayer',
              series_name: 'Prayer Series',
              speaker: 'Ps. Grace',
              notes: 'Prayer notes',
              status: 'published',
            },
          ],
        };
      }
      if (u.includes('/api/songs')) return { ok: true, json: async () => [] };
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <TeachingHub token="member-jwt" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    // Cloud sync badge and hydrated note appear
    await waitFor(() => {
      expect(screen.getByTestId('cloud-sync-badge')).toHaveTextContent('Synced to cloud');
      expect(screen.getByLabelText('My Sermon Notes')).toHaveValue('Cloud-synced reflection');
    });

    // Series filter pills render and filter teachings
    expect(screen.getByRole('button', { name: 'All Series' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prayer Series' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Power of Prayer/i })).toBeInTheDocument();
    });

    // Toggle bookmark -> sends PUT /api/teachings/notes
    await user.click(screen.getByRole('button', { name: /Bookmark/i }));
    await waitFor(() => {
      expect(putBodies.some((b) => Array.isArray(b.bookmarks) && b.bookmarks.includes('t2'))).toBe(true);
    });

    // Bilingual check
    await i18n.changeLanguage('zh');
    await waitFor(() => {
      expect(screen.getByTestId('cloud-sync-badge')).toHaveTextContent('已同步至云端');
    });
  });

  it('falls back to localStorage for guest users without calling /api/teachings/notes', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/api/teachings')) {
        return {
          ok: true,
          json: async () => [
            { id: 't1', title: 'Guest Sermon', series_name: 'Foundations', notes: 'Outline', status: 'published' },
          ],
        };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <TeachingHub token={null} BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    const textarea = await screen.findByLabelText('My Sermon Notes');
    await user.type(textarea, 'My local note');

    expect(localStorage.getItem('ps_sermon_notes_t1')).toBe('My local note');
    const calledNotesEndpoint = fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/teachings/notes'));
    expect(calledNotesEndpoint).toBe(false);
  });

  it('saves series_name and uploads Study PDF to Drive in StudioCmsManager', async () => {
    const user = userEvent.setup();
    let teachingPostBody = null;
    let uploadBody = null;

    vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      const u = String(url);
      if (u.includes('/api/upload') && opts?.method === 'POST') {
        uploadBody = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({
            driveId: 'pdf-1',
            url: '/api/image?id=pdf-1&download=1&name=guide.pdf&type=application%2Fpdf',
            name: 'guide.pdf',
          }),
        };
      }
      if (u.includes('/api/teachings') && opts?.method === 'POST') {
        teachingPostBody = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ id: 't-new', ...teachingPostBody }) };
      }
      if (u.includes('/api/teachings')) return { ok: true, json: async () => [] };
      if (u.includes('/api/events')) return { ok: true, json: async () => [] };
      if (u.includes('/api/news')) return { ok: true, json: async () => [] };
      if (u.includes('/api/gallery')) return { ok: true, json: async () => ({ items: [] }) };
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioCmsManager token="admin-jwt" BASE_URL="http://localhost:5001" />
      </MemoryRouter>
    );

    await user.type(await screen.findByLabelText(/Teaching Series/i), 'Romans Study');
    await user.type(screen.getByPlaceholderText(/Walking in Unshakeable Hope/i), 'Romans 8');

    const pdfFile = new File(['%PDF-1.4 mock'], 'guide.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByLabelText('Upload Study PDF to Drive');
    await user.upload(fileInput, pdfFile);

    await waitFor(() => {
      expect(uploadBody).not.toBeNull();
      expect(uploadBody.folder).toBe('teaching');
    });

    await user.click(screen.getByRole('button', { name: 'Publish to Client PWA' }));

    await waitFor(() => {
      expect(teachingPostBody).not.toBeNull();
      expect(teachingPostBody.series_name).toBe('Romans Study');
      expect(teachingPostBody.pdf_url).toContain('/api/image?id=pdf-1');
    });
  });
});
