import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import StudioPushComposer from '../components/StudioPushComposer';
import TopBar from '../components/TopBar';

describe('PS-202: Studio PWA Web Push Composer & Client Bell', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('StudioPushComposer', () => {
    const mockStats = {
      total_subscribers: 286,
      audiences: {
        all: 286,
        worship: 24,
        leaders: 8,
      },
    };

    it('loads live subscriber stats and updates live push preview as admin types', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => mockStats,
      });

      render(<StudioPushComposer token="admin-jwt" BASE_URL="" />);

      await waitFor(() => {
        expect(screen.getByTestId('push-subscriber-count')).toHaveTextContent(
          '286 PWA Push Subscribers'
        );
      });

      await user.type(
        screen.getByLabelText('Notification Title'),
        'Christmas Eve Candlelight'
      );
      await user.type(
        screen.getByLabelText('Message Body'),
        'Grab your 1-tap QR Check-In Pass!'
      );
      await user.click(screen.getByRole('button', { name: '/teaching' }));

      expect(screen.getByTestId('push-preview-title')).toHaveTextContent(
        'Christmas Eve Candlelight'
      );
      expect(screen.getByTestId('push-preview-body')).toHaveTextContent(
        'Grab your 1-tap QR Check-In Pass!'
      );
      expect(screen.getByLabelText('Deep Link Route')).toHaveValue('/teaching');
    });

    it('shows validation error if title or body is empty', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => mockStats,
      });

      render(<StudioPushComposer token="admin-jwt" BASE_URL="" />);

      await user.click(screen.getByRole('button', { name: /Send Push Now/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Please enter both a notification title and message body.'
      );
    });

    it('sends test push to self and broadcasts to selected audience', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        if (String(url).includes('/api/notifications/stats')) {
          return { ok: true, json: async () => mockStats };
        }
        if (String(url).includes('/api/notifications/send') && opts?.method === 'POST') {
          return {
            ok: true,
            json: async () => ({ sent: 24, failed: 0, pruned: 1 }),
          };
        }
        return { ok: true, json: async () => ({}) };
      });

      render(<StudioPushComposer token="admin-jwt" BASE_URL="http://localhost:3000" />);

      await waitFor(() => {
        expect(screen.getByTestId('push-subscriber-count')).toHaveTextContent('286');
      });

      await user.type(screen.getByLabelText('Notification Title'), 'Rehearsal Reminder');
      await user.type(screen.getByLabelText('Message Body'), 'Saturday 4:00 PM at Sanctuary');

      // Send Test to Me
      await user.click(screen.getByRole('button', { name: 'Send Test to Me' }));

      await waitFor(() => {
        expect(screen.getByTestId('push-delivery-result')).toHaveTextContent(
          /Test push sent/i
        );
      });

      const sendCalls = fetchSpy.mock.calls.filter(([url]) =>
        String(url).includes('/api/notifications/send')
      );
      const testBody = JSON.parse(sendCalls[0][1].body);
      expect(testBody).toMatchObject({
        title: 'Rehearsal Reminder',
        body: 'Saturday 4:00 PM at Sanctuary',
        audience: 'self',
      });

      // Broadcast to Worship Team
      await user.selectOptions(screen.getByLabelText('Target Audience'), 'worship');
      await user.click(screen.getByRole('button', { name: /Send Push Now/i }));

      await waitFor(() => {
        expect(screen.getByTestId('push-delivery-result')).toHaveTextContent(
          'Broadcast complete: 24 delivered, 0 failed, 1 expired pruned.'
        );
      });

      const allSendCalls = fetchSpy.mock.calls.filter(([url]) =>
        String(url).includes('/api/notifications/send')
      );
      const broadcastBody = JSON.parse(allSendCalls[1][1].body);
      expect(broadcastBody).toMatchObject({
        audience: 'worship',
      });
    });

    it('renders bilingual Chinese labels when switched to zh', async () => {
      await i18n.changeLanguage('zh');
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => mockStats,
      });

      render(<StudioPushComposer token="admin-jwt" BASE_URL="" />);

      await waitFor(() => {
        expect(screen.getByText('PWA 网页推送编辑与群发')).toBeInTheDocument();
        expect(screen.getByText('286 位 PWA 推送订阅者')).toBeInTheDocument();
      });
    });
  });

  describe('TopBar Push Bell', () => {
    it('renders bell button and shows graceful status banner when clicked', async () => {
      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <TopBar token={null} logout={vi.fn()} userRole={null} />
        </MemoryRouter>
      );

      const bell = screen.getByRole('button', { name: 'Enable push notifications' });
      await user.click(bell);

      expect(screen.getByTestId('push-bell-banner')).toBeInTheDocument();
    });
  });
});
