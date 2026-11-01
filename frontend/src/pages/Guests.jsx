import { useState } from 'react'
import { BellRing, CalendarPlus, Check, LogOut, MailWarning, UserRoundPlus, X } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { BOOKABLE_ROOMS } from '../lib/rooms'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, localDate, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

function getGuestDetails(session) {
  if (session.notes?.startsWith('guest:')) {
    try {
      return JSON.parse(session.notes.slice(6))
    } catch {
      return { name: 'Walk-in guest', phone: '', email: '', walk_in_fee: 0 }
    }
  }
  return { name: 'Walk-in guest', phone: session.notes || '', email: '', walk_in_fee: 0 }
}

export default function Guests() {
  const [date, setDate] = useState(localDate())
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data: sessions, loading, error, reload } = useResource('/sessions')
  const guests = (sessions || []).filter((session) => !session.member_id)
  const todaysGuests = guests.filter((session) => localDate(session.scheduled_start) === localDate())
  const activeGuests = todaysGuests.filter((session) => session.status === 'active').length
  const visibleGuests = guests.filter((session) => localDate(session.scheduled_start) === date)

  async function bookGuest(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const start = new Date(fields.scheduled_start)
    const guest = {
      name: fields.name.trim(),
      phone: fields.phone.trim(),
      email: fields.email.trim(),
      walk_in_fee: Number(fields.walk_in_fee || 0),
    }

    setNotice('')
    setErrorMessage('')
    try {
      await request('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          room: fields.room,
          scheduled_start: start.toISOString(),
          scheduled_end: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
          notes: `guest:${JSON.stringify(guest)}`,
        }),
      })
      form.reset()
      setNotice(`${guest.name} added to the guest schedule.`)
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function updateGuest(session, action) {
    setNotice('')
    setErrorMessage('')
    try {
      const guest = getGuestDetails(session)
      const body = action === 'checkout'
        ? { walk_in_fee: Number(guest.walk_in_fee || 0), payment_method: 'cash' }
        : undefined
      await request(`/sessions/${session.id}/${action}`, {
        method: 'PATCH',
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      setNotice(action === 'checkin' ? `${guest.name} checked in.` : action === 'checkout' ? `${guest.name} checked out.` : 'Guest booking cancelled.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function notifyGuest(session, type) {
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

  return (
    <div className="page-content">
      <PageHeader eyebrow="Front desk / Visitors" title="Guests" description="Book and manage sauna visits for people without memberships." />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>

      <div className="metric-grid metric-grid-compact guest-metrics">
        <article className="metric"><div className="metric-topline"><span>Guest visits today</span><UserRoundPlus size={17} /></div><strong>{todaysGuests.length}</strong></article>
        <article className="metric metric-orange"><div className="metric-topline"><span>Currently visiting</span><LogOut size={17} /></div><strong>{activeGuests}</strong></article>
        <article className="metric metric-blue"><div className="metric-topline"><span>All guest bookings</span><CalendarPlus size={17} /></div><strong>{guests.length}</strong></article>
      </div>

      <Panel title="Add a guest visit" detail="Guest sessions last one hour; optional entry fees are recorded at checkout." className="form-panel guest-form-panel">
        <form className="form-grid guest-form" onSubmit={bookGuest}>
          <label>Guest name<input name="name" required maxLength="100" placeholder="Full name" /></label>
          <label>Phone number<input name="phone" type="tel" maxLength="40" placeholder="Optional contact number" /></label>
          <label>Email<input name="email" type="email" maxLength="254" placeholder="Optional email address" /></label>
          <label>Room<select name="room">{BOOKABLE_ROOMS.map((room) => <option key={room}>{room}</option>)}</select></label>
          <label>Visit starts<input name="scheduled_start" type="datetime-local" required /></label>
          <label>Entry fee (KES)<input name="walk_in_fee" type="number" min="0" step="1" defaultValue="0" /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><UserRoundPlus size={16} />Add guest</button></div>
        </form>
      </Panel>

      <Panel title="Guest schedule" detail={`${visibleGuests.length} visits`} action={<label className="date-field"><span>Date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : visibleGuests.length ? <div className="table-scroll"><table>
          <thead><tr><th>Guest</th><th>Visit</th><th>Room</th><th>Entry fee</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{visibleGuests.map((session) => {
            const guest = getGuestDetails(session)
            return <tr key={session.id}>
              <td><strong>{guest.name}</strong>{(guest.email || guest.phone) && <small className="table-subline">{guest.email || guest.phone}</small>}</td>
              <td><strong>{formatDate(session.scheduled_start, { hour: 'numeric', minute: '2-digit' })}</strong><small className="table-subline">until {formatDate(session.scheduled_end, { hour: 'numeric', minute: '2-digit' })}</small></td>
              <td>{session.room}</td><td>{Number(guest.walk_in_fee) > 0 ? formatMoney(guest.walk_in_fee) : '—'}</td><td><StatusBadge value={session.status} /></td>
              <td className="row-actions">
                {session.status === 'scheduled' && <button className="icon-button" aria-label={`Check in ${guest.name}`} title="Check in guest" onClick={() => updateGuest(session, 'checkin')}><Check size={16} /></button>}
                {session.status === 'active' && <button className="icon-button" aria-label={`Check out ${guest.name}`} title="Check out guest" onClick={() => updateGuest(session, 'checkout')}><LogOut size={16} /></button>}
                {session.status === 'scheduled' && new Date(session.scheduled_start) > new Date() && <button className="icon-button" aria-label={`Send reminder to ${guest.name}`} title="Send appointment reminder" onClick={() => notifyGuest(session, 'upcoming')}><BellRing size={16} /></button>}
                {session.status === 'scheduled' && new Date(session.scheduled_end) <= new Date() && <button className="icon-button icon-danger" aria-label={`Mark ${guest.name} missed and notify`} title="Mark missed and notify guest" onClick={() => notifyGuest(session, 'missed')}><MailWarning size={16} /></button>}
                {session.status === 'scheduled' && <button className="icon-button icon-danger" aria-label={`Cancel ${guest.name} visit`} title="Cancel booking" onClick={() => updateGuest(session, 'cancel')}><X size={16} /></button>}
              </td>
            </tr>
          })}</tbody>
        </table></div> : <EmptyState title="No guest visits on this date" detail="Add a guest visit above or select another date." />}
      </Panel>
    </div>
  )
}