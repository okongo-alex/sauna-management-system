import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Mail, Pencil, Phone, Save, Trash2, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function MemberProfile() {
  const { id } = useParams()
  const { data: member, loading, error, reload } = useResource(`/members/${id}`)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '', date_of_birth: '', health_notes: '' })
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!member) return
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      date_of_birth: member.date_of_birth || '',
      health_notes: member.health_notes || '',
    })
  }, [member])

  function startEditing() {
    setActionError('')
    setEditing(true)
  }

  function cancelEditing() {
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      date_of_birth: member.date_of_birth || '',
      health_notes: member.health_notes || '',
    })
    setActionError('')
    setEditing(false)
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    try {
      await request(`/members/${id}`, { method: 'PUT', body: JSON.stringify(editForm) })
      setEditing(false)
      setNotice('Member profile updated.')
      reload()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function archiveMember() {
    setSaving(true)
    setActionError('')
    try {
      await request(`/members/${id}`, { method: 'DELETE' })
      setConfirmDelete(false)
      setEditing(false)
      setNotice('Member deleted and subscription cancelled. Historical activity has been retained.')
      reload()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="People / Member profile"
        title={member?.name || 'Member profile'}
        description={member?.archived_at ? 'Archived record · personal details removed, historical activity retained.' : 'Contact details, membership history, and recent activity.'}
        action={<div className="profile-header-actions"><Link className="button button-secondary" to="/members"><ArrowLeft size={15} />Member directory</Link>{member && !member.archived_at && !editing && <><button className="button button-primary" onClick={startEditing}><Pencil size={15} />Edit profile</button><button className="button button-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={14} />Delete member</button></>}</div>}
      />
      <Notice tone="success">{notice}</Notice><Notice>{actionError}</Notice>
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading ? <LoadingState label="Loading member profile" /> : member && <>
        {confirmDelete && !member.archived_at && <Panel title="Delete member" detail="This cannot be undone." className="member-delete-panel">
          <p>Personal and contact details will be removed, active subscriptions cancelled, and future appointments cancelled. Previous memberships, sessions, and transactions will remain in the archived history.</p>
          <div className="form-actions"><button className="button button-danger" disabled={saving} onClick={archiveMember}><Trash2 size={14} />{saving ? 'Deleting…' : 'Confirm delete & cancel subscription'}</button><button className="button button-secondary" disabled={saving} onClick={() => setConfirmDelete(false)}>Keep member</button></div>
        </Panel>}
        <div className="member-profile-grid">
          <Panel title="Member details" detail="Profile and contact information" className="member-details-panel">
            {member.archived_at ? <div className="archived-profile-note"><StatusBadge value="archived" /><p>Personal contact and health information has been removed. Membership, session, and transaction history remains available below.</p></div> : editing ? <form className="form-grid member-edit-form" onSubmit={saveProfile}>
              <label>Full name<input name="name" required maxLength="100" value={editForm.name} onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))} /></label>
              <label>Email<input name="email" type="email" required value={editForm.email} onChange={(event) => setEditForm((current) => ({ ...current, email: event.target.value }))} /></label>
              <label>Phone<input name="phone" type="tel" value={editForm.phone} onChange={(event) => setEditForm((current) => ({ ...current, phone: event.target.value }))} /></label>
              <label>Date of birth<input name="date_of_birth" type="date" value={editForm.date_of_birth} onChange={(event) => setEditForm((current) => ({ ...current, date_of_birth: event.target.value }))} /></label>
              <label className="field-wide">Health notes<textarea name="health_notes" rows="3" value={editForm.health_notes} onChange={(event) => setEditForm((current) => ({ ...current, health_notes: event.target.value }))} /></label>
              <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}><Save size={15} />{saving ? 'Saving…' : 'Save changes'}</button><button className="button button-secondary" type="button" disabled={saving} onClick={cancelEditing}>Cancel</button></div>
            </form> : <div className="member-details-list">
              <div><UserRound size={16} /><span><small>Full name</small><strong>{member.name}</strong></span></div>
              <div><Mail size={16} /><span><small>Email</small><strong>{member.email}</strong></span></div>
              <div><Phone size={16} /><span><small>Phone</small><strong>{member.phone || 'Not provided'}</strong></span></div>
              <div><CalendarDays size={16} /><span><small>Date of birth</small><strong>{formatDate(member.date_of_birth)}</strong></span></div>
              <div className="member-health-notes"><span><small>Health notes</small><strong>{member.health_notes || 'No health notes recorded'}</strong></span></div>
            </div>}
          </Panel>

          <Panel title="Membership history" detail={`${member.memberships?.length || 0} subscriptions`} className="membership-history-panel">
            {member.memberships?.length ? <div className="membership-history-list">
              {member.memberships.map((membership) => <article className="membership-history-row" key={membership.id}>
                <div className="membership-history-main">
                  <div><strong>{membership.plan_name}</strong><StatusBadge value={membership.status} /></div>
                  <small>{formatDate(membership.start_date)} – {formatDate(membership.end_date)}</small>
                </div>
                <div className="membership-history-meta">
                  <strong>{formatMoney(membership.price)}</strong>
                  <small>{membership.sessions_limit == null ? `${membership.sessions_used} sessions used` : `${membership.sessions_used} / ${membership.sessions_limit} sessions`}</small>
                </div>
              </article>)}
            </div> : <EmptyState title="No memberships yet" detail="This member has no subscription history." />}
          </Panel>
        </div>

        <Panel title="Recent sessions" detail="Latest appointments">
          {member.recent_sessions?.length ? <div className="table-scroll"><table>
            <thead><tr><th>Session</th><th>Room</th><th>Status</th></tr></thead>
            <tbody>{member.recent_sessions.map((session) => <tr key={session.id}><td>{formatDate(session.scheduled_start, { dateStyle: 'medium', timeStyle: 'short' })}</td><td>{session.room}{session.massage_room ? ` + ${session.massage_room}` : ''}</td><td><StatusBadge value={session.status} /></td></tr>)}</tbody>
          </table></div> : <EmptyState title="No sessions recorded" />}
        </Panel>

        <Panel title="Recent transactions" detail="Payment history retained for this member">
          {member.recent_transactions?.length ? <div className="table-scroll"><table>
            <thead><tr><th>Transaction</th><th>Date</th><th>Status</th><th className="numeric">Amount</th></tr></thead>
            <tbody>{member.recent_transactions.map((transaction) => <tr key={transaction.id}><td><strong>{transaction.description || transaction.category}</strong><small className="table-subline">{transaction.category} · {transaction.type}</small></td><td>{formatDate(transaction.logged_at)}</td><td><StatusBadge value={transaction.status} /></td><td className="numeric">{formatMoney(transaction.amount)}</td></tr>)}</tbody>
          </table></div> : <EmptyState title="No transactions recorded" />}
        </Panel>
      </>}
    </div>
  )
}