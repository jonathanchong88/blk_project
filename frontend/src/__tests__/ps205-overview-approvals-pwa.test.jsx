import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '../i18n';
import { StudioOverview } from '../components/StudioPages';
import UserList from '../components/UserList';
import ProtectedRoute from '../components/ProtectedRoute';

const initialUsers = [
  {
    id: 101,
    name: 'Emily Tan',
    email: 'emily.tan@gmail.com',
    username: 'emily',
    role: 'member',
    is_active: false,
    created_at: '2026-12-04T08:00:00Z',
  },
  {
    id: 102,
    name: 'Joshua Lim',
    email: 'joshua.lim@outlook.com',
    username: 'joshua',
    role: 'member',
    is_active: false,
    created_at: '2026-12-04T09:00:00Z',
  },
  {
    id: 103,
    name: 'Ps. Daniel Tan',
    email: 'daniel@church.org',
    username: 'daniel',
    role: 'admin',
    is_active: true,
    created_at: '2026-11-01T08:00:00Z',
  },
];

describe('PS-205: Studio Overview Approvals Polish & PWA QA', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('filters Pending Member Approvals Queue, assigns role, and updates pending count on 1-click Approve/Reject', async () => {
    const user = userEvent.setup();
    let usersState = [...initialUsers];

    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).includes('/api/users/status') && opts?.method === 'PUT') {
        const body = JSON.parse(opts.body);
        if (body.is_active) {
          usersState = usersState.map((u) =>
            u.id === body.user_id ? { ...u, is_active: true, role: body.role || u.role } : u
          );
        } else {
          usersState = usersState.filter((u) => u.id !== body.user_id);
        }
        return { ok: true, json: async () => ({ success: true }) };
      }
      if (String(url).includes('/api/users')) {
        return { ok: true, json: async () => usersState };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <UserList token="admin-jwt" BASE_URL="" userRole="admin" currentUserId={103} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Pending Member Approvals Queue (2)')).toBeInTheDocument();
    });

    // Filter by name/email
    const queue = screen.getByRole('region', { name: 'Pending Member Approvals Queue' });
    const filterInput = screen.getByLabelText('Filter by name or email...');
    await user.type(filterInput, 'joshua');
    expect(within(queue).getByText('Joshua Lim')).toBeInTheDocument();
    expect(within(queue).queryByText('Emily Tan')).not.toBeInTheDocument();

    // Assign role Worship Team and 1-click Approve
    await user.selectOptions(screen.getByLabelText('Role for Joshua Lim'), 'worship_team');
    await user.click(within(queue).getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(screen.getByText('Pending Member Approvals Queue (1)')).toBeInTheDocument();
    });

    const approveCall = fetchMock.mock.calls.find(
      ([u, o]) => String(u).includes('/api/users/status') && o?.method === 'PUT'
    );
    expect(approveCall).toBeTruthy();
    expect(JSON.parse(approveCall[1].body)).toEqual({
      user_id: 102,
      is_active: true,
      role: 'worship_team',
    });

    // Clear filter and Reject Emily Tan
    await user.clear(filterInput);
    await waitFor(() => {
      expect(within(queue).getByText('Emily Tan')).toBeInTheDocument();
    });
    await user.click(within(queue).getByRole('button', { name: 'Reject' }));

    await waitFor(() => {
      expect(screen.getByText('Pending Member Approvals Queue (0)')).toBeInTheDocument();
    });
  });

  it('opens + Invite Leader modal and assigns leader role', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url, opts) => {
      if (String(url).includes('/api/users/status') && opts?.method === 'PUT') {
        return { ok: true, json: async () => ({ success: true }) };
      }
      if (String(url).includes('/api/users')) {
        return { ok: true, json: async () => initialUsers };
      }
      return { ok: true, json: async () => [] };
    });

    render(
      <MemoryRouter>
        <StudioOverview token="admin-jwt" BASE_URL="" userRole="admin" currentUserId={103} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '+ Invite Leader' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: '+ Invite Leader' }));
    expect(screen.getByRole('dialog', { name: 'Invite Leader' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Select Member'), '101');
    await user.selectOptions(screen.getByLabelText('Assign Role'), 'editor');
    await user.click(screen.getByRole('button', { name: 'Assign Leader' }));

    await waitFor(() => {
      expect(screen.getByText('Leader role assigned!')).toBeInTheDocument();
    });

    const inviteCall = fetchMock.mock.calls.find(
      ([u, o]) => String(u).includes('/api/users/status') && o?.method === 'PUT'
    );
    expect(JSON.parse(inviteCall[1].body)).toEqual({
      user_id: '101',
      is_active: true,
      role: 'editor',
    });
  });

  it('renders bilingual Chinese labels and blocks non-studio members from /studio/overview', async () => {
    await i18n.changeLanguage('zh');
    vi.spyOn(window, 'fetch').mockResolvedValue({ ok: true, json: async () => initialUsers });

    render(
      <MemoryRouter>
        <StudioOverview token="admin-jwt" BASE_URL="" userRole="admin" currentUserId={103} />
        <UserList token="admin-jwt" BASE_URL="" userRole="admin" currentUserId={103} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('待审核成员队列 (2)')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: '+ 邀请同工' })).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/studio/overview']}>
        <Routes>
          <Route path="/" element={<div>Client Home</div>} />
          <Route
            path="/studio/overview"
            element={
              <ProtectedRoute
                token="member-jwt"
                userRole="member"
                isApproved={true}
                profileLoading={false}
                allowedRoles={['admin', 'editor', 'developer']}
              >
                <div>Studio Overview</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Client Home')).toBeInTheDocument();
    expect(screen.queryByText('Studio Overview')).not.toBeInTheDocument();
  });
});
