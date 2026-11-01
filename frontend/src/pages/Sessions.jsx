import { useState } from 'react'
import { BellRing, CalendarPlus, Check, Clock3, LogOut, MailWarning, X } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { BOOKABLE_ROOMS } from '../lib/rooms'
import { EmptyState, ErrorState, formatDate, LoadingState, localDate, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Sessions() {
  const [date, setDate] = useState(localDate())
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data: sessions, loading, error, reload } = useResource(`/sessions?date=${date}`)
  const { data: membersData } = useResource('/members?limit=100')

  async function updateSession(id, action, body = {}) {
    setNotice('')
    setErrorMessage('')
    try {
      await request(`/sessions/${id}/${action}`, { method: 'PATCH', body: JSON.stringify(body) })
      setNotice(action === 'checkin' ? 'Member checked in.' : action === 'checkout' ? 'Session checked out.' : 'Session cancelled.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function notifyClient(session, type) {
    setNotice('')
    setErrorMessage('')
    try {
      const result = await request(`/sessions/${session.id}/notify`, {
        method: 'POST',
        body: JSON.stringify({ type }),
      })
      setNotice(result.message)
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function bookSession(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const start = new Date(fields.scheduled_start)
    const end = new Date(start.getTime() + 60 * 60 * 1000)
    setNotice('')
    setErrorMessage('')
    try {
      await request('/sessions', { method: 'POST', body: JSON.stringify({
        member_id: fields.member_id || null,
        room: fields.room,
        scheduled_start: start.toISOString(),
        scheduled_end: end.toISOString(),
      }) })
      form.reset()
      setNotice('Session booked for one hour.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Front desk" title="Sessions" description="Keep room bookings moving from arrival through checkout." />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>

      <Panel title="Book a session" detail="Bookings are one hour; room conflicts are checked automatically." className="form-panel">
        <form className="form-grid session-form" onSubmit={bookSession}>
          <label>Member<select name="member_id" defaultValue=""><option value="">Walk-in / no member</option>{(membersData?.data || []).map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label>
          <label>Room<select name="room">{BOOKABLE_ROOMS.map((room) => <option key={room}>{room}</option>)}</select></label>
          <label className="field-wide">Start time<input type="datetime-local" name="scheduled_start" required /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><CalendarPlus size={16} />Book session</button></div>
        </form>
      </Panel>

      <Panel title="Session schedule" detail={`${sessions?.length || 0} bookings`} action={<label className="date-field"><span>Date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : sessions?.length ? <div className="table-scroll"><table>
          <thead><tr><th>Time</th><th>Member</th><th>Room</th><th>Status</th><th className="action-column">Actions</th></tr></thead>
          <tbody>{sessions.map((session) => <tr key={session.id}>
            <td><strong>{formatDate(session.scheduled_start, { hour: 'numeric', minute: '2-digit' })}</strong><small className="table-subline">until {formatDate(session.scheduled_end, { hour: 'numeric', minute: '2-digit' })}</small></td>
            <td>{session.member_name || 'Walk-in'}</td><td>{session.room}</td><td><StatusBadge value={session.status} /></td>
            <td className="row-actions">
              {session.status === 'scheduled' && <button className="icon-button" aria-label="Check in" title="Check in" onClick={() => updateSession(session.id, 'checkin')}><Check size={16} /></button>}
              {session.status === 'active' && <button className="icon-button" aria-label="Check out" title="Check out" onClick={() => updateSession(session.id, 'checkout')}><LogOut size={16} /></button>}
              {session.status === 'scheduled' && new Date(session.scheduled_start) > new Date() && <button className="icon-button" aria-label="Send appointment reminder" title="Send appointment reminder" onClick={() => notifyClient(session, 'upcoming')}><BellRing size={16} /></button>}
              {session.status === 'scheduled' && new Date(session.scheduled_end) <= new Date() && <button className="icon-button icon-danger" aria-label="Mark missed and notify client" title="Mark missed and notify client" onClick={() => notifyClient(session, 'missed')}><MailWarning size={16} /></button>}
              {session.status === 'scheduled' && <button className="icon-button icon-danger" aria-label="Cancel session" title="Cancel session" onClick={() => updateSession(session.id, 'cancel')}><X size={16} /></button>}
              {session.status === 'scheduled' && <span className="row-action-hint"><Clock3 size={13} />Ready</span>}
            </td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No sessions on this date" detail="Choose another day or create a booking above." />}
      </Panel>
    </div>
  )
}