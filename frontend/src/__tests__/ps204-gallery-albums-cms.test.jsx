import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import Activities from '../components/Activities';
import StudioCmsManager from '../components/StudioCmsManager';
import ProtectedRoute from '../components/ProtectedRoute';

const mockAlbums = [
  {
    id: 1,
    title: 'Christmas Outreach',
    category: 'Outreach',
    album_date: '2026-12-01',
    photo_count: 48,
    cover_url: '/api/image?id=cover1',
  },
  {
    id: 2,
    title: 'Youth Camp 2026',
    category: 'Youth',
    album_date: '2026-11-15',
    photo_count: 120,
    cover_url: '/api/image?id=cover2',
  },
  {
    id: 3,
    title: 'Baptism Sunday',
    category: 'Sunday',
    album_date: '2026-10-20',
    photo_count: 64,
    cover_url: '/api/image?id=cover3',
  },
];

const mockAlbumPhotos = [
  { id: 'p1', name: 'outreach-1.jpg', url: '/api/image?id=p1' },
  { id: 'p2', name: 'outreach-2.jpg', url: '/api/image?id=p2' },
];

describe('PS-204: Google Drive Photo Albums & Studio CMS News/Albums', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('renders 2-column Drive albums, filters by category, opens album & lightbox, and hides admin controls in Client Mode', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('album_id=1')) {
        return {
          ok: true,
          json: async () => ({
            albums: mockAlbums,
            images: mockAlbumPhotos,
            total: 2,
            totalPages: 1,
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          albums: mockAlbums,
          images: [],
          total: 0,
          totalPages: 1,
        }),
      };
    });

    render(<Activities token="admin-jwt" BASE_URL="" userRole="admin" clientMode={true} />);

    await waitFor(() => {
      expect(screen.getByText('Photo Albums 活动相册')).toBeInTheDocument();
    });

    expect(screen.getByText('Christmas Outreach')).toBeInTheDocument();
    expect(screen.getByText('Youth Camp 2026')).toBeInTheDocument();
    expect(screen.getByText('Baptism Sunday')).toBeInTheDocument();
    expect(screen.getAllByText('DRIVE').length).toBe(3);
    expect(screen.queryByRole('button', { name: /Upload/i })).not.toBeInTheDocument();

    // Filter by Youth
    await user.click(screen.getByRole('tab', { name: 'Youth' }));
    expect(screen.getByText('Youth Camp 2026')).toBeInTheDocument();
    expect(screen.queryByText('Christmas Outreach')).not.toBeInTheDocument();

    // Back to All Albums and open Christmas Outreach
    await user.click(screen.getByRole('tab', { name: 'All Albums' }));
    await user.click(screen.getByText('Christmas Outreach'));

    await waitFor(() => {
      expect(screen.getByAltText('outreach-1.jpg')).toBeInTheDocument();
    });
    expect(screen.queryByTitle('Delete')).not.toBeInTheDocument();

    // Open Lightbox and navigate Next
    await user.click(screen.getByAltText('outreach-1.jpg'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
  });

  it('creates and publishes News & Notices inside Studio CMS News tab', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).includes('/api/news') && opts?.method === 'POST') {
        const body = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ id: 99, ...body }) };
      }
      if (String(url).includes('/api/news')) {
        return {
          ok: true,
          json: async () => [
            { id: 1, title: 'Food Bank Drive', date_from: '2026-12-01', status: 'published' },
          ],
        };
      }
      if (String(url).includes('/api/gallery')) {
        return { ok: true, json: async () => ({ albums: mockAlbums, images: [], total: 3 }) };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioCmsManager token="editor-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('tab', { name: /News & Notices/i }));
    await waitFor(() => {
      expect(screen.getByText('Food Bank Drive')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Title'), 'Christmas Eve Candlelight');
    await user.type(screen.getByLabelText('Description / Details'), 'Invite friends and family!');
    await user.click(screen.getByRole('button', { name: 'Publish to Client PWA' }));

    await waitFor(() => {
      expect(screen.getByText('News published to Client PWA!')).toBeInTheDocument();
    });

    const postCall = fetchMock.mock.calls.find(
      ([u, o]) => String(u).includes('/api/news') && o?.method === 'POST'
    );
    expect(postCall).toBeTruthy();
    expect(JSON.parse(postCall[1].body)).toMatchObject({
      title: 'Christmas Eve Candlelight',
      status: 'published',
    });
  });

  it('creates a Google Drive album inside Studio CMS Albums tab', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).includes('/api/gallery') && opts?.method === 'POST') {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({ id: 44, ...body, photo_count: 0 }),
        };
      }
      if (String(url).includes('/api/gallery')) {
        return { ok: true, json: async () => ({ albums: mockAlbums, images: [], total: 3 }) };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioCmsManager token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('tab', { name: /Google Drive Albums/i }));
    await waitFor(() => {
      expect(screen.getByText('Create Google Drive Album')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Album Title'), 'Worship Night');
    await user.selectOptions(screen.getByLabelText('Category'), 'Youth');
    await user.click(screen.getByRole('button', { name: 'Create Album' }));

    await waitFor(() => {
      expect(screen.getByText('Drive album created!')).toBeInTheDocument();
    });

    const createCall = fetchMock.mock.calls.find(
      ([u, o]) => String(u).includes('/api/gallery') && o?.method === 'POST'
    );
    expect(createCall).toBeTruthy();
    expect(JSON.parse(createCall[1].body)).toMatchObject({
      action: 'create_album',
      title: 'Worship Night',
      category: 'Youth',
    });
  });

  it('supports bilingual Chinese labels and blocks non-studio members from /studio/cms', async () => {
    await i18n.changeLanguage('zh');
    vi.spyOn(window, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ albums: mockAlbums, images: [], total: 3 }),
    });

    render(<Activities token={null} BASE_URL="" userRole={null} clientMode={true} />);
    await waitFor(() => {
      expect(screen.getByText('活动相册 Photo Albums')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: '全部相册' })).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/studio/cms']}>
        <Routes>
          <Route path="/" element={<div>Client Home</div>} />
          <Route
            path="/studio/cms"
            element={
              <ProtectedRoute
                token="member-jwt"
                userRole="member"
                isApproved={true}
                profileLoading={false}
                allowedRoles={['admin', 'editor', 'developer']}
              >
                <div>Studio CMS</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Client Home')).toBeInTheDocument();
    expect(screen.queryByText('Studio CMS')).not.toBeInTheDocument();
  });
});
