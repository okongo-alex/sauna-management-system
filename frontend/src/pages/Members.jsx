import { useState } from 'react'
import { Plus, Search, UserRoundPlus } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, LoadingState, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Members() {
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data, loading, error, reload } = useResource(`/members?limit=100&search=${encodeURIComponent(search)}`)
  const members = data?.data || []

  async function addMember(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setNotice('')
    setErrorMessage('')
    try {
      await request('/members', { method: 'POST', body: JSON.stringify(fields) })
      form.reset()
      setShowForm(false)
      setNotice('Member added to the directory.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="People" title="Members" description="Member profiles, contact details, and current access." action={<button className="button button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={17} />Add member</button>} />
      <Notice tone="success">{notice}</Notice>
      <Notice>{errorMessage}</Notice>

      {showForm && <Panel title="New member" detail="Add a profile to the club directory" className="form-panel">
        <form className="form-grid" onSubmit={addMember}>
          <label>Full name<input name="name" required placeholder="e.g. Amina Njoroge" /></label>
          <label>Email<input type="email" name="email" required placeholder="name@example.com" /></label>
          <label>Phone<input name="phone" placeholder="+254 ..." /></label>
          <label>Date of birth<input type="date" name="date_of_birth" /></label>
          <label className="field-wide">Health notes<textarea name="health_notes" rows="2" placeholder="Relevant care notes (optional)" /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><UserRoundPlus size={16} />Save member</button><button className="button button-quiet" type="button" onClick={() => setShowForm(false)}>Cancel</button></div>
        </form>
      </Panel>}

      <Panel title="Member directory" detail={`${data?.total ?? '—'} profiles`} action={<label className="search-field"><Search size={16} /><input aria-label="Search members" placeholder="Search name, email, phone" value={search} onChange={(event) => setSearch(event.target.value)} /></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : members.length ? <div className="table-scroll"><table>
          <thead><tr><th>Member</th><th>Contact</th><th>Membership</th><th>Expires</th><th>Joined</th></tr></thead>
          <tbody>{members.map((member) => (
            <tr key={member.id}>
              <td><div className="member-cell"><span className="avatar">{member.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><strong>{member.name}</strong></div></td>
              <td><span>{member.email}</span><small className="table-subline">{member.phone || 'No phone added'}</small></td>
              <td>{member.plan_name ? <><strong>{member.plan_name}</strong><small className="table-subline"><StatusBadge value={member.membership_status} /></small></> : <span className="subtle">No active plan</span>}</td>
              <td>{formatDate(member.membership_expires)}</td>
              <td>{formatDate(member.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div> : <EmptyState title="No members found" detail={search ? 'Try another name, email, or phone number.' : 'Add the first member to start building your directory.'} />}
      </Panel>
    </div>
  )
}