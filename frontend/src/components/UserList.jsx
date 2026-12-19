import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function UserList({ token, BASE_URL, userRole, currentUserId, onUsersChanged, showPendingQueue = true }) {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingSearch, setPendingSearch] = useState('');
  const [pendingRoles, setPendingRoles] = useState({});
  const [approvalSavingId, setApprovalSavingId] = useState(null);
  const [approvalError, setApprovalError] = useState('');
  const [statusBanner, setStatusBanner] = useState(null);
  const [dirFilter, setDirFilter] = useState('all'); // 'all' | 'pending' | 'leaders'
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const canViewUsers = ['admin', 'developer', 'editor'].includes(userRole);

  useEffect(() => {
    if (!canViewUsers) {
      setLoading(false);
      return;
    }
    
    const fetchUsers = async () => {
      try {
        const response = await fetch(`${BASE_URL}/api/users`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          setUsers(data);
        }
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, [token, BASE_URL, canViewUsers]);

  if (loading) return <div>{t('users.loading')}</div>;
  if (!canViewUsers) return <div style={{ padding: '20px', textAlign: 'center' }}>{t('users.no_permission')}</div>;

  const toggleStatus = async (userId, currentStatus) => {
    const newStatus = currentStatus === false ? true : false;
    const confirmMessage = newStatus ? t('users.confirm.activate') : t('users.confirm.deactivate');
    if (!window.confirm(confirmMessage)) return;

    try {
      const response = await fetch(`${BASE_URL}/api/users/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ user_id: userId, is_active: newStatus })
      });
      if (response.ok) {
        setUsers(users.map(u => u.id === userId ? { ...u, is_active: newStatus } : u));
      } else {
        setStatusBanner({ type: 'error', text: t('users.alert.status_fail') });
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleResetPassword = async (email) => {
    if (!email) {
      setStatusBanner({ type: 'error', text: t('users.alert.no_email') });
      return;
    }
    if (!window.confirm(t('users.confirm.reset', { email }))) return;

    try {
      const response = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        setStatusBanner({ type: 'success', text: t('users.alert.reset_success') });
        if (data.testLink) console.log("Reset Link:", data.testLink);
      } else {
        setStatusBanner({ type: 'error', text: data.message || t('users.alert.reset_fail') });
      }
    } catch (error) {
      console.error('Error sending reset link:', error);
    }
  };

  const filteredUsers = users.filter(user => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = (
      (user.username && user.username.toLowerCase().includes(query)) ||
      (user.name && user.name.toLowerCase().includes(query)) ||
      (user.phone && user.phone.includes(query))
    );

    const age = user.age ? parseInt(user.age) : null;
    let matchesAge = true;

    if (minAge !== '') {
        const min = parseInt(minAge);
        if (age === null || age < min) matchesAge = false;
    }
    if (maxAge !== '') {
        const max = parseInt(maxAge);
        if (age === null || age > max) matchesAge = false;
    }

    const matchesDir =
      dirFilter === 'pending'
        ? user.is_active === false
        : dirFilter === 'leaders'
        ? ['admin', 'editor', 'developer', 'pastor', 'worship_leader', 'usher'].includes(user.role)
        : true;

    return matchesSearch && matchesAge && matchesDir;
  });

  const isAdmin = ['admin', 'developer'].includes(userRole);
  const canEditUser = (userId) => isAdmin || userId === currentUserId;

  const pendingUsers = users.filter((u) => u.is_active === false);
  const filteredPending = pendingUsers.filter((u) => {
    const q = pendingSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.username && u.username.toLowerCase().includes(q))
    );
  });

  const handlePendingDecision = async (pendingUser, approve) => {
    setApprovalSavingId(pendingUser.id);
    setApprovalError('');
    const chosenRole = pendingRoles[pendingUser.id] || pendingUser.role || 'member';

    try {
      const response = await fetch(`${BASE_URL}/api/users/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_id: pendingUser.id,
          is_active: approve,
          ...(approve ? { role: chosenRole } : {}),
        }),
      });
      if (!response.ok) {
        setApprovalError(t('users.alert.status_fail'));
        return;
      }

      if (approve) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === pendingUser.id ? { ...u, is_active: true, role: chosenRole } : u
          )
        );
      } else {
        setUsers((prev) => prev.filter((u) => u.id !== pendingUser.id));
      }
      if (onUsersChanged) onUsersChanged();
    } catch (error) {
      console.error('Error updating approval:', error);
      setApprovalError(t('users.alert.status_fail'));
    } finally {
      setApprovalSavingId(null);
    }
  };

  return (
    <div className="user-list-container">
      {statusBanner && (
        <div className={`ps-inline-banner ${statusBanner.type}`} role="status" data-testid="userlist-banner">
          <span>{statusBanner.text}</span>
          <button type="button" className="ps-inline-banner-close" onClick={() => setStatusBanner(null)}>
            ×
          </button>
        </div>
      )}
      {/* Pending Member Approvals Queue (02a) */}
      {showPendingQueue && (
      <section className="studio-approvals-queue" aria-label={t('overview.pending_queue_title')}>
        <div className="studio-approvals-head">
          <h3>
            {t('overview.pending_queue_title')} ({pendingUsers.length})
          </h3>
          <input
            type="text"
            className="studio-approvals-search"
            placeholder={t('overview.filter_placeholder')}
            aria-label={t('overview.filter_placeholder')}
            value={pendingSearch}
            onChange={(e) => setPendingSearch(e.target.value)}
          />
        </div>

        {approvalError && (
          <p className="home-pwa-rsvp-error" role="alert">
            {approvalError}
          </p>
        )}

        {filteredPending.length === 0 ? (
          <p className="studio-approvals-empty">{t('overview.pending_empty')}</p>
        ) : (
          <ul className="studio-approvals-list">
            {filteredPending.map((u) => {
              const displayName = u.name || u.username || u.email || 'Member';
              const displayEmail = u.email || u.username || '';
              const appliedDate = u.created_at
                ? new Date(u.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '';
              const selectedRole = pendingRoles[u.id] || u.role || 'member';

              return (
                <li key={u.id} className="studio-approvals-row">
                  <div className="studio-approvals-user">
                    <div className="studio-approvals-avatar">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="studio-approvals-meta">
                      <div className="studio-approvals-name">{displayName}</div>
                      <div className="studio-approvals-email">
                        {displayEmail}
                        {appliedDate ? ` • ${t('overview.applied_prefix')} ${appliedDate}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="studio-approvals-actions">
                    <select
                      aria-label={`${t('overview.role_for')} ${displayName}`}
                      className="studio-approvals-role-select"
                      value={selectedRole}
                      onChange={(e) =>
                        setPendingRoles((prev) => ({ ...prev, [u.id]: e.target.value }))
                      }
                    >
                      <option value="member">{t('overview.role_member')}</option>
                      <option value="worship_team">{t('overview.role_worship')}</option>
                      <option value="media_pa">{t('overview.role_media')}</option>
                      <option value="editor">{t('overview.role_editor')}</option>
                      <option value="admin">{t('overview.role_admin')}</option>
                    </select>
                    <button
                      type="button"
                      className="studio-approvals-approve-btn"
                      disabled={approvalSavingId === u.id}
                      onClick={() => handlePendingDecision(u, true)}
                    >
                      {t('overview.approve')}
                    </button>
                    <button
                      type="button"
                      className="studio-approvals-reject-btn"
                      disabled={approvalSavingId === u.id}
                      onClick={() => handlePendingDecision(u, false)}
                    >
                      {t('overview.reject')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      )}

      <div className="ps-user-dir-head" style={{ marginBottom: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#18181b' }}>
          {t('studio_form.member_directory')}
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="ps-user-dir-pills" role="group" aria-label={t('studio_form.member_directory')}>
            <button
              type="button"
              className={`ps-user-dir-pill ${dirFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDirFilter('all')}
            >
              {t('studio_form.filter_all')} ({users.length})
            </button>
            <button
              type="button"
              className={`ps-user-dir-pill pending ${dirFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setDirFilter('pending')}
            >
              {t('studio_form.filter_pending')} ({pendingUsers.length})
            </button>
            <button
              type="button"
              className={`ps-user-dir-pill leaders ${dirFilter === 'leaders' ? 'active' : ''}`}
              onClick={() => setDirFilter('leaders')}
            >
              {t('studio_form.filter_leaders')} (
              {users.filter((u) => ['admin', 'editor', 'developer', 'pastor', 'worship_leader', 'usher'].includes(u.role)).length}
              )
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className="ps-studio-pill-secondary"
            style={{ padding: '5px 12px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
            {t('users.button.filters')}
          </button>
        </div>
      </div>

      <div style={{ marginBottom: '15px' }}>
        <input
          type="text"
          placeholder={t('users.search.placeholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: '100%', padding: '10px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ddd' }}
        />
      </div>

      {isFilterOpen && (
        <>
          <div 
            style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000 }}
            onClick={() => setIsFilterOpen(false)}
          />
          <div style={{
            position: 'fixed', top: 0, right: 0, bottom: 0, width: '300px', backgroundColor: 'white', zIndex: 1001,
            boxShadow: '-2px 0 5px rgba(0,0,0,0.1)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0 }}>{t('users.filters.title')}</h3>
              <button onClick={() => setIsFilterOpen(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#666' }}>&times;</button>
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.9rem', color: '#333' }}>{t('users.filters.age_range')}</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1 }}>
                    <input
                    type="number"
                    placeholder={t('users.filters.min')}
                    value={minAge}
                    onChange={(e) => setMinAge(e.target.value)}
                    style={{ width: '100%', padding: '10px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ddd' }}
                    />
                </div>
                <div style={{ flex: 1 }}>
                    <input
                    type="number"
                    placeholder={t('users.filters.max')}
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value)}
                    style={{ width: '100%', padding: '10px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ddd' }}
                    />
                </div>
              </div>
            </div>

            <div style={{ marginTop: 'auto', display: 'flex', gap: '10px' }}>
                <button 
                onClick={() => { setSearchQuery(''); setMinAge(''); setMaxAge(''); }}
                style={{ flex: 1, padding: '10px', backgroundColor: '#f8f9fa', border: '1px solid #ddd', borderRadius: '4px', cursor: 'pointer', color: '#333' }}
                >
                {t('users.filters.clear')}
                </button>
                <button 
                onClick={() => setIsFilterOpen(false)}
                className="ps-btn-primary"
                style={{ flex: 1, padding: '10px' }}
                >
                {t('users.filters.done')}
                </button>
            </div>
          </div>
        </>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} data-testid="member-directory-list">
        {filteredUsers.map((user) => {
          const isPending = user.is_active === false;
          const roleLabel = (user.role || 'member')
            .split('_')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
          return (
            <div key={user.id} className="ps-user-row">
              <div className="ps-user-row-meta">
                <div className="ps-user-row-name">{user.name || user.username}</div>
                <div className="ps-user-row-sub">
                  {user.email || `@${user.username}`}
                  {user.phone && (
                    <>
                      {' · '}
                      <a
                        href={`https://wa.me/${user.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#16a34a', textDecoration: 'none', fontWeight: 600 }}
                        title="Chat on WhatsApp"
                      >
                        WhatsApp
                      </a>
                    </>
                  )}
                </div>
              </div>

              <div className="ps-user-row-actions">
                <span className="ps-user-role-badge">
                  {isPending ? `Requested: ${roleLabel}` : roleLabel}
                </span>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => toggleStatus(user.id, user.is_active)}
                    className={`ps-user-status-badge ${isPending ? 'pending' : 'active'}`}
                    style={{ border: 'none', cursor: 'pointer' }}
                  >
                    {isPending ? t('studio_form.filter_pending') : t('users.status.active')}
                  </button>
                ) : (
                  <span className={`ps-user-status-badge ${isPending ? 'pending' : 'active'}`}>
                    {isPending ? t('studio_form.filter_pending') : t('users.status.active')}
                  </span>
                )}

                {isPending && isAdmin ? (
                  <button
                    type="button"
                    className="ps-user-approve-btn"
                    disabled={approvalSavingId === user.id}
                    onClick={() => handlePendingDecision(user, true)}
                  >
                    {t('studio_form.approve')}
                  </button>
                ) : (
                  canEditUser(user.id) && (
                    <button
                      type="button"
                      className="ps-user-edit-btn"
                      onClick={() => navigate(`/studio/users/${user.id}/edit`)}
                      title={t('users.button.edit')}
                      aria-label="Edit User"
                    >
                      {t('studio_form.edit_role')}
                    </button>
                  )
                )}

                {isAdmin && user.email && (
                  <button
                    type="button"
                    onClick={() => handleResetPassword(user.email)}
                    title={t('users.button.reset')}
                    aria-label={t('users.button.reset')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#71717a', padding: '4px' }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default UserList;