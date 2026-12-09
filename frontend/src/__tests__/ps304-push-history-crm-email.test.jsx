import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import StudioPushComposer from '../components/StudioPushComposer';
import SalvationList from '../components/SalvationList';
import ProtectedRoute, { STUDIO_ROLES } from '../components/ProtectedRoute';

const sampleHistory = [
  {
    id: 'log-1',
    title: 'Sunday Service Tomorrow',
    audience: 'all',
    sent_by_name: 'Admin',
    delivered_count: 18,
    failed_count: 0,
    created_at: '2026-12-08T10:00:00.000Z',
  },
];

const sampleCommitments = [
  {
    id: 101,
    first_name: 'Grace',
    last_name: 'Lin',
    email: 'grace@example.com',
    phone: '012-3456789',
    card_type: 'salvation',
    status: 'new',
  },
  {
    id: 102,
    first_name: 'NoEmail',
    last_name: 'Guest',
    email: '',
    card_type: 'prayer',
    status: 'new',
  },
];

describe('PS-304: Push Broadcast History, Templates & CRM Follow-Up Email Trigger', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('applies Quick Broadcast Templates, loads Recent Broadcast History, and refreshes after send', async () => {
    const user = userEvent.setup();
    let historyCalls = 0;

    global.fetch = vi.fn((url, options = {}) => {
      if (url.includes('/api/notifications/stats')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({ total_subscribers: 12, audiences: { all: 12, worship: 4, leaders: 3 } }),
        });
      }
      if (url.includes('/api/notifications/history')) {
        historyCalls += 1;
        const rows =
          historyCalls === 1
            ? sampleHistory
            : [
                {
                  id: 'log-2',
                  title: 'Sunday Service Tomorrow at 10:00 AM',
                  audience: 'all',
                  sent_by_name: 'Admin',
                  delivered_count: 12,
                  failed_count: 0,
                  created_at: '2026-12-09T05:00:00.000Z',
                },
                ...sampleHistory,
              ];
        return Promise.resolve({ ok: true, json: () => Promise.resolve(rows) });
      }
      if (url.includes('/api/notifications/send') && options.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ sent: 12, failed: 0, pruned: 0 }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    render(
      <MemoryRouter initialEntries={['/studio/crm']}>
        <StudioPushComposer token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Sunday Service Tomorrow')).toBeInTheDocument();
    });

    // Click Quick Template
    await user.click(screen.getByRole('button', { name: 'Sunday Service Reminder' }));
    expect(screen.getByLabelText('Notification Title')).toHaveValue(
      'Sunday Service Tomorrow at 10:00 AM'
    );

    // Broadcast and verify history refreshes
    await user.click(screen.getByRole('button', { name: /Send Push Now/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Sunday Service Tomorrow at 10:00 AM').length).toBeGreaterThanOrEqual(2);
    });
  });

  it('triggers Follow-Up Email for CRM cards with email and omits button when email is missing', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((url, options = {}) => {
      if (url.includes('/api/salvation/commitments')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleCommitments) });
      }
      if (url.includes('/api/users')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/salvation/follow-up-email') && options.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, recipient: 'grace@example.com' }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(
      <MemoryRouter initialEntries={['/studio/crm']}>
        <SalvationList token="admin-jwt" BASE_URL="" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Grace Lin')).toBeInTheDocument();
    });

    const emailButtons = screen.getAllByRole('button', { name: /Send Follow-Up Email/i });
    expect(emailButtons).toHaveLength(1); // Only Grace Lin has email

    await user.click(emailButtons[0]);
    await waitFor(() => {
      expect(screen.getByText('Follow-up email sent to grace@example.com!')).toBeInTheDocument();
    });
  });

  it('redirects non-studio users away from /studio/crm and supports Chinese labels', async () => {
    render(
      <MemoryRouter initialEntries={['/studio/crm']}>
        <Routes>
          <Route
            path="/studio/crm"
            element={
              <ProtectedRoute
                token="member-jwt"
                allowedRoles={STUDIO_ROLES}
                userRole="member"
                isApproved={true}
                profileLoading={false}
                unauthorizedRedirect="/"
              >
                <div>Studio CRM</div>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<div data-testid="client-home">Client Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('client-home')).toBeInTheDocument();

    await i18n.changeLanguage('zh');
    expect(i18n.t('push.history.title')).toBe('最近推送记录');
    expect(i18n.t('crm.send_email')).toBe('发送跟进邮件');
  });
});
