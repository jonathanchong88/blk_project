import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import ClientShell from '../components/ClientShell';

describe('PS-505: PWA Offline Caching & Render Production Launch Audit', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('renders offline indicator banner in ClientShell when offline and hides when back online in EN and zh', async () => {
    render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route
            path="/*"
            element={
              <ClientShell token="tok" logout={vi.fn()} userRole="member" isApproved={true} />
            }
          >
            <Route path="events" element={<div>Events Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(screen.getByTestId('offline-banner')).toHaveTextContent(
      'Offline mode — showing cached QR pass & worship setlists'
    );

    await act(async () => {
      await i18n.changeLanguage('zh');
    });

    expect(screen.getByTestId('offline-banner')).toHaveTextContent(
      '离线模式 — 正在显示已缓存的签到码与敬拜歌单'
    );

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();
  });

  it('configures power-station-v2 runtime API caching for QR passes and worship setlists in sw.js', () => {
    const swPath = path.resolve(process.cwd(), 'public/sw.js');
    const swSource = fs.readFileSync(swPath, 'utf8');

    expect(swSource).toContain("const CACHE_NAME = 'power-station-v2'");
    expect(swSource).toContain("const API_CACHE_NAME = 'power-station-api-v2'");
    expect(swSource).toContain('/api/events');
    expect(swSource).toContain('/api/attendees');
    expect(swSource).toContain('/api/worship/schedule');
    expect(swSource).toContain('/api/songs');
    expect(swSource).toContain("addEventListener('notificationclick'");
    expect(swSource).toContain('clients.openWindow');
  });

  it('includes all required production and dev env keys in render.yaml without hardcoded secrets', () => {
    const renderYamlPath = path.resolve(process.cwd(), '../render.yaml');
    const renderYaml = fs.readFileSync(renderYamlPath, 'utf8');

    const requiredKeys = [
      'VAPID_PUBLIC_KEY',
      'VAPID_PRIVATE_KEY',
      'VITE_VAPID_PUBLIC_KEY',
      'FRONTEND_URL',
      'VITE_FRONTEND_URL',
      'CRON_SECRET',
      'GOOGLE_CLIENT_EMAIL',
      'GOOGLE_PRIVATE_KEY',
      'GOOGLE_DRIVE_FOLDER_ID',
      'RESEND_FROM_EMAIL',
    ];

    for (const key of requiredKeys) {
      expect(renderYaml).toContain(`key: ${key}`);
    }
    expect(renderYaml).not.toContain('7JjPWn_U37hrUgkHGCvRI');
  });
});
