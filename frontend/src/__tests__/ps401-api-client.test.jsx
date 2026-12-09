import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import apiClient, {
  apiFetch,
  configureApiClient,
  resetApiClientConfig,
} from '../utils/apiClient';
import App from '../App';

vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      signOut: vi.fn().mockResolvedValue({}),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

describe('PS-401: apiClient Wrapper & App Fetch Isolation', () => {
  beforeEach(() => {
    localStorage.clear();
    resetApiClientConfig();
    vi.restoreAllMocks();
  });

  it('attaches Authorization header from localStorage and omits it when no token exists', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });

    await apiFetch('/api/events');
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBeUndefined();

    localStorage.setItem('token', 'abc-123');
    await apiFetch('/api/profile');
    expect(fetchSpy.mock.calls[1][1].headers.Authorization).toBe('Bearer abc-123');
  });

  it('triggers onUnauthorized on 401 and onForbidden on 403 unless skipAuthHandlers is true', async () => {
    const onUnauthorized = vi.fn();
    const onForbidden = vi.fn();
    configureApiClient({ baseUrl: 'http://localhost:5001', onUnauthorized, onForbidden });

    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) });

    await apiFetch('/api/profile');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await apiFetch('/api/studio/analytics');
    expect(onForbidden).toHaveBeenCalledTimes(1);

    await apiFetch('/api/profile', { skipAuthHandlers: true });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('serializes JSON in apiClient.post and throws structured errors on failure', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ saved: true }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Validation failed' }),
      });

    const res = await apiClient.post('/api/events', { title: 'Sunday Service' }, { token: 'jwt-1' });
    expect(res).toEqual({ saved: true });

    await expect(apiClient.get('/api/bad')).rejects.toMatchObject({
      message: 'Validation failed',
      status: 400,
    });
  });

  it('does not globally monkey-patch window.fetch when App mounts', async () => {
    const originalFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    window.fetch = originalFetch;

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(window.fetch).toBe(originalFetch);
    });
  });
});
