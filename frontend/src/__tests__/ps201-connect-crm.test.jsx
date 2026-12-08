import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../i18n';
import Salvation from '../components/Salvation';
import SalvationList from '../components/SalvationList';

describe('PS-201: Next-Step Connect Hub (/connect) & Studio CRM Pipeline (/studio/crm)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  describe('Client PWA /connect Hub', () => {
    it('renders the Next-Step hero and all 4 Connect action cards', () => {
      render(<Salvation BASE_URL="" />);

      expect(screen.getByText('NEXT STEP • 认识救恩')).toBeInTheDocument();
      expect(screen.getByText('Begin a New Life in Christ')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'I DECIDED TO FOLLOW JESUS' })
      ).toBeInTheDocument();

      expect(screen.getByTestId('connect-card-prayer')).toBeInTheDocument();
      expect(screen.getByTestId('connect-card-cell_group')).toBeInTheDocument();
      expect(screen.getByTestId('connect-card-serve')).toBeInTheDocument();
      expect(screen.getByTestId('connect-card-pastor')).toBeInTheDocument();
    });

    it('submits a Salvation Decision card with card_type="salvation"', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'Commitment recorded successfully' }),
      });

      render(<Salvation BASE_URL="http://localhost:3000" />);

      await user.click(
        screen.getByRole('button', { name: 'I DECIDED TO FOLLOW JESUS' })
      );
      expect(screen.getByTestId('connect-form-modal')).toBeInTheDocument();

      await user.type(screen.getByLabelText('First Name'), 'Kevin');
      await user.type(screen.getByLabelText('Last Name'), 'Tan');
      await user.type(screen.getByLabelText('Email Address'), 'kevin@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i), '0123456789');

      await user.click(screen.getByRole('button', { name: 'Submit My Decision' }));

      await waitFor(() => {
        expect(screen.getByText('Thank You')).toBeInTheDocument();
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        'http://localhost:3000/api/salvation/commit',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
      );
      const sentBody = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(sentBody).toMatchObject({
        first_name: 'Kevin',
        last_name: 'Tan',
        email: 'kevin@example.com',
        card_type: 'salvation',
      });
    });

    it('opens a Connect action card (Prayer Request) and submits card_type="prayer"', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'Commitment recorded successfully' }),
      });

      render(<Salvation BASE_URL="" />);

      await user.click(screen.getByTestId('connect-card-prayer'));
      expect(screen.getByTestId('connect-form-modal')).toBeInTheDocument();

      await user.type(screen.getByLabelText('First Name'), 'Aaron');
      await user.type(screen.getByLabelText('Last Name'), 'Goh');
      await user.type(screen.getByLabelText('Email Address'), 'aaron@example.com');
      await user.type(
        screen.getByLabelText(/Details \/ Prayer or Ministry Note/i),
        'Please pray for my family.'
      );

      await user.click(screen.getByRole('button', { name: 'Send Connect Card' }));

      await waitFor(() => {
        expect(screen.getByText('Thank You')).toBeInTheDocument();
      });

      const sentBody = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(sentBody).toMatchObject({
        first_name: 'Aaron',
        last_name: 'Goh',
        card_type: 'prayer',
        notes: 'Please pray for my family.',
      });
    });
  });

  describe('Studio /studio/crm Pipeline (SalvationList)', () => {
    const mockCards = [
      {
        id: 101,
        first_name: 'Kevin',
        last_name: 'Tan',
        email: 'kevin@example.com',
        phone: '012-1112222',
        decision_type: 'I followed Jesus today',
        card_type: 'salvation',
        status: 'new',
        assigned_to: '',
        assigned_name: '',
        pastoral_notes: '',
        created_at: '2026-12-04T09:00:00Z',
      },
      {
        id: 102,
        first_name: 'Mei',
        last_name: 'Ling',
        email: 'mei@example.com',
        phone: '',
        decision_type: 'Join a Cell Group',
        card_type: 'cell_group',
        status: 'contacted',
        assigned_to: 'leader-1',
        assigned_name: 'Ps. Daniel',
        pastoral_notes: 'Invited to Balakong cell',
        created_at: '2026-12-03T09:00:00Z',
      },
    ];

    const mockUsers = [
      { id: 'leader-1', full_name: 'Ps. Daniel', role: 'admin', is_active: true },
      { id: 'leader-2', full_name: 'Rachel Lim', role: 'editor', is_active: true },
      { id: 'member-1', full_name: 'Regular Member', role: 'member', is_active: true },
    ];

    it('renders New badge, filters by status, and updates status + assignee via PATCH', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
        const u = String(url);
        if (u.includes('/api/salvation/commitments') && (!opts || opts.method !== 'PATCH')) {
          return { ok: true, json: async () => mockCards };
        }
        if (u.includes('/api/users')) {
          return { ok: true, json: async () => mockUsers };
        }
        if (u.includes('/api/salvation/commitments') && opts?.method === 'PATCH') {
          const body = JSON.parse(opts.body);
          return { ok: true, json: async () => body };
        }
        return { ok: true, json: async () => [] };
      });

      render(<SalvationList token="admin-jwt" BASE_URL="" />);

      await waitFor(() => {
        expect(screen.getByTestId('crm-card-101')).toBeInTheDocument();
      });

      expect(screen.getByTestId('crm-new-badge')).toHaveTextContent('1 New');
      expect(screen.getByTestId('crm-card-102')).toBeInTheDocument();

      // Filter by Contacted
      await user.click(screen.getByRole('tab', { name: 'Contacted' }));
      expect(screen.queryByTestId('crm-card-101')).not.toBeInTheDocument();
      expect(screen.getByTestId('crm-card-102')).toBeInTheDocument();

      // Back to All
      await user.click(screen.getByRole('tab', { name: 'All' }));
      expect(screen.getByTestId('crm-card-101')).toBeInTheDocument();

      // Transition Kevin Tan from New -> Contacted
      await user.selectOptions(screen.getByLabelText('Status Kevin'), 'contacted');

      await waitFor(() => {
        expect(screen.getByTestId('crm-new-badge')).toHaveTextContent('0 New');
      });

      // Assign Kevin Tan to Rachel Lim
      await user.selectOptions(
        screen.getByLabelText('Assigned Pastor / Leader Kevin'),
        'leader-2'
      );

      await waitFor(() => {
        const patchCalls = fetchSpy.mock.calls.filter(
          ([u, opts]) => String(u).includes('/api/salvation/commitments') && opts?.method === 'PATCH'
        );
        expect(patchCalls.length).toBeGreaterThanOrEqual(2);
        const lastPatch = JSON.parse(patchCalls[patchCalls.length - 1][1].body);
        expect(lastPatch).toMatchObject({
          id: 101,
          assigned_to: 'leader-2',
          assigned_name: 'Rachel Lim',
        });
      });
    });

    it('renders bilingual Chinese labels when language is switched to zh', async () => {
      await i18n.changeLanguage('zh');
      vi.spyOn(window, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => [],
      });

      const { unmount } = render(<Salvation BASE_URL="" />);
      expect(screen.getByText('在基督里开启新生命')).toBeInTheDocument();
      expect(screen.getByText('提交代祷请求')).toBeInTheDocument();
      unmount();

      render(<SalvationList token="admin-jwt" BASE_URL="" />);
      await waitFor(() => {
        expect(screen.getByText('决志与连结跟进卡片')).toBeInTheDocument();
      });
    });
  });
});
