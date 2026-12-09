import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';

const STATUS_FILTERS = ['all', 'new', 'contacted', 'connected'];
const STUDIO_ASSIGNEE_ROLES = new Set(['admin', 'editor', 'developer']);

function SalvationList({ token, BASE_URL }) {
  const { t } = useTranslation();
  const [commitments, setCommitments] = useState([]);
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [emailingId, setEmailingId] = useState(null);
  const [emailStatusById, setEmailStatusById] = useState({});
  const [noteDrafts, setNoteDrafts] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    Promise.all([
      fetch(`${BASE_URL}/api/salvation/commitments`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch(`${BASE_URL}/api/users`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ])
      .then(([cardsData, usersData]) => {
        if (!active) return;
        const cards = Array.isArray(cardsData) ? cardsData : [];
        setCommitments(cards);

        const drafts = {};
        cards.forEach((c) => {
          drafts[String(c.id)] = c.pastoral_notes || '';
        });
        setNoteDrafts(drafts);

        const users = Array.isArray(usersData) ? usersData : [];
        const studioLeaders = users.filter(
          (u) => u.is_active !== false && STUDIO_ASSIGNEE_ROLES.has(u.role)
        );
        setLeaders(studioLeaders);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [BASE_URL, token]);

  const newCount = useMemo(
    () => commitments.filter((c) => (c.status || 'new') === 'new').length,
    [commitments]
  );

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return commitments.filter((c) => {
      const cardStatus = c.status || 'new';
      if (statusFilter !== 'all' && cardStatus !== statusFilter) return false;
      if (!q) return true;
      const fullName = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
      const email = (c.email || '').toLowerCase();
      const typeLabel = t(`crm.type.${c.card_type || 'salvation'}`).toLowerCase();
      const decision = (c.decision_type || '').toLowerCase();
      return (
        fullName.includes(q) ||
        email.includes(q) ||
        typeLabel.includes(q) ||
        decision.includes(q)
      );
    });
  }, [commitments, statusFilter, searchQuery, t]);

  const patchCard = async (cardId, patchPayload) => {
    setSavingId(String(cardId));
    setErrorMsg('');
    try {
      const res = await fetch(`${BASE_URL}/api/salvation/commitments`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: cardId, ...patchPayload }),
      });
      if (!res.ok) throw new Error('Update failed');
      const updated = await res.json();
      setCommitments((prev) =>
        prev.map((c) => (String(c.id) === String(cardId) ? { ...c, ...updated } : c))
      );
    } catch (err) {
      console.error('Failed to update CRM card:', err);
      setErrorMsg(t('crm.error'));
    } finally {
      setSavingId(null);
    }
  };

  const handleAssigneeChange = (cardId, leaderId) => {
    const matched = leaders.find((l) => String(l.id) === String(leaderId));
    const assignedName = matched
      ? matched.full_name || matched.username || matched.email || ''
      : '';
    patchCard(cardId, {
      assigned_to: leaderId || '',
      assigned_name: assignedName,
    });
  };

  const handleSendFollowUpEmail = async (card) => {
    if (!card?.email) return;
    const key = String(card.id);
    setEmailingId(key);
    setEmailStatusById((prev) => ({ ...prev, [key]: null }));
    try {
      const res = await fetch(`${BASE_URL}/api/salvation/follow-up-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commitment_id: card.id,
          email: card.email,
          name: `${card.first_name || ''} ${card.last_name || ''}`.trim() || 'Friend',
          card_type: card.card_type || 'salvation',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || t('crm.email_error'));
      }
      setEmailStatusById((prev) => ({
        ...prev,
        [key]: { type: 'success', text: t('crm.email_sent', { email: card.email }) },
      }));
    } catch (err) {
      setEmailStatusById((prev) => ({
        ...prev,
        [key]: { type: 'error', text: err.message || t('crm.email_error') },
      }));
    } finally {
      setEmailingId(null);
    }
  };

  if (loading) {
    return <div className="studio-crm-loading">{t('studio.loading')}</div>;
  }

  return (
    <div className="studio-crm-container">
      {/* Header row with title & New count badge */}
      <div className="studio-crm-header">
        <div className="studio-crm-title-group">
          <h2>{t('crm.title')}</h2>
          <span className="studio-crm-new-badge" data-testid="crm-new-badge">
            {t('crm.new_badge', { count: newCount })}
          </span>
        </div>

        <input
          type="search"
          className="studio-crm-search"
          placeholder={t('crm.search_placeholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label={t('crm.search_placeholder')}
        />
      </div>

      {/* Status Filter Pills */}
      <div className="studio-crm-filters" role="tablist" aria-label="CRM status filters">
        {STATUS_FILTERS.map((filterKey) => (
          <button
            key={filterKey}
            type="button"
            role="tab"
            aria-selected={statusFilter === filterKey}
            className={`studio-crm-filter-pill${statusFilter === filterKey ? ' active' : ''}`}
            onClick={() => setStatusFilter(filterKey)}
          >
            {t(`crm.filter.${filterKey}`)}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="studio-crm-error" role="alert">
          {errorMsg}
        </div>
      )}

      {/* Card List */}
      {filteredCards.length === 0 ? (
        <div className="studio-crm-empty">
          {commitments.length === 0 ? t('crm.empty') : t('crm.empty_filtered')}
        </div>
      ) : (
        <div className="studio-crm-list">
          {filteredCards.map((c) => {
            const cardStatus = c.status || 'new';
            const cardType = c.card_type || 'salvation';
            const isSaving = savingId === String(c.id);
            const dateLabel = c.created_at
              ? new Date(c.created_at).toLocaleDateString()
              : '';

            return (
              <article
                key={c.id}
                className="studio-crm-card"
                data-testid={`crm-card-${c.id}`}
              >
                <div className="studio-crm-card-top">
                  <div>
                    <div className="studio-crm-card-name-row">
                      <strong>
                        {c.first_name} {c.last_name}
                      </strong>
                      <span className={`studio-crm-status-pill ${cardStatus}`}>
                        {t(`crm.filter.${cardStatus}`)}
                      </span>
                    </div>
                    <div className="studio-crm-card-meta">
                      <span>{t(`crm.type.${cardType}`)}</span>
                      {dateLabel && <span>• {dateLabel}</span>}
                      {c.assigned_name && (
                        <span>
                          • {t('crm.assigned_label')}: {c.assigned_name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="studio-crm-card-contact">
                  <span>{c.email}</span>
                  {c.phone && <span>• {c.phone}</span>}
                  {c.decision_type && <span>• {c.decision_type}</span>}
                </div>

                {c.notes && <p className="studio-crm-card-notes">“{c.notes}”</p>}

                <div className="studio-crm-card-controls">
                  <label className="studio-crm-control">
                    <span>{t('crm.status_label')}</span>
                    <select
                      aria-label={`${t('crm.status_label')} ${c.first_name}`}
                      value={cardStatus}
                      disabled={isSaving}
                      onChange={(e) => patchCard(c.id, { status: e.target.value })}
                    >
                      <option value="new">{t('crm.filter.new')}</option>
                      <option value="contacted">{t('crm.filter.contacted')}</option>
                      <option value="connected">{t('crm.filter.connected')}</option>
                    </select>
                  </label>

                  <label className="studio-crm-control">
                    <span>{t('crm.assigned_label')}</span>
                    <select
                      aria-label={`${t('crm.assigned_label')} ${c.first_name}`}
                      value={c.assigned_to || ''}
                      disabled={isSaving}
                      onChange={(e) => handleAssigneeChange(c.id, e.target.value)}
                    >
                      <option value="">{t('crm.unassigned')}</option>
                      {leaders.map((leader) => {
                        const label =
                          leader.full_name || leader.username || leader.email;
                        return (
                          <option key={leader.id} value={leader.id}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>

                <div className="studio-crm-pastoral-row">
                  <input
                    type="text"
                    placeholder={t('crm.notes_placeholder')}
                    value={noteDrafts[String(c.id)] ?? ''}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [String(c.id)]: e.target.value,
                      }))
                    }
                    aria-label={`${t('crm.notes_label')} ${c.first_name}`}
                  />
                  <button
                    type="button"
                    className="studio-crm-save-btn"
                    disabled={isSaving}
                    onClick={() =>
                      patchCard(c.id, {
                        pastoral_notes: noteDrafts[String(c.id)] ?? '',
                      })
                    }
                  >
                    {isSaving ? t('crm.saving') : t('crm.save_notes')}
                  </button>
                  {c.email && (
                    <button
                      type="button"
                      className="studio-crm-email-btn"
                      disabled={emailingId === String(c.id)}
                      onClick={() => handleSendFollowUpEmail(c)}
                    >
                      <Mail size={13} aria-hidden="true" />
                      <span>
                        {emailingId === String(c.id) ? t('crm.sending_email') : t('crm.send_email')}
                      </span>
                    </button>
                  )}
                </div>

                {emailStatusById[String(c.id)] && (
                  <div
                    className={`studio-crm-email-status ${emailStatusById[String(c.id)].type}`}
                    role="status"
                  >
                    {emailStatusById[String(c.id)].text}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default SalvationList;