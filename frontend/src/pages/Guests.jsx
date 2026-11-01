import { useState } from 'react'
import { BellRing, CalendarPlus, Check, LogOut, MailWarning, UserRoundPlus, X } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { MASSAGE_ROOMS, SAUNA_ROOMS, SESSION_SERVICES } from '../lib/rooms'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, localDate, Notice, PageHeader, Panel, PaymentDialog, StatusBadge } from '../components/Shared'

function getGuestDetails(session) {
  if (session.notes?.startsWith('guest:')) {
    try {
      const details = JSON.parse(session.notes.slice(6))
      return { ...details, price: Number(details.price ?? details.walk_in_fee ?? 0) }
    } catch {
      return { name: 'Walk-in guest', phone: '', email: '', price: 0 }
    }
  }
  return { name: 'Walk-in guest', phone: session.notes || '', email: '', price: 0 }
}

export default function Guests() {
  const [date, setDate] = useState(localDate())
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [serviceType, setServiceType] = useState('sauna')
  const [selectedRoom, setSelectedRoom] = useState(SAUNA_ROOMS[0])
  const [checkInSession, setCheckInSession] = useState(null)
  const [processingPayment, setProcessingPayment] = useState(false)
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
      price: Number(fields.price || 0),
    }

    setNotice('')
    setErrorMessage('')
    try {
      await request('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          room: fields.room,
          massage_room: fields.massage_room || null,
          service_type: fields.service_type,
          price: guest.price,
          pay_at_booking: fields.payment_timing === 'booking',
          payment_method: fields.payment_method,
          scheduled_start: start.toISOString(),
          scheduled_end: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
          notes: `guest:${JSON.stringify(guest)}`,
        }),
      })
      form.reset()
      setServiceType('sauna')
      setSelectedRoom(SAUNA_ROOMS[0])
      setNotice(fields.payment_timing === 'booking' ? `${guest.name} booked and payment recorded.` : `${guest.name} booked; payment is due at check-in.`)
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function updateGuest(session, action, body = {}) {
    setNotice('')
    setErrorMessage('')
    try {
      const guest = getGuestDetails(session)
      await request(`/sessions/${session.id}/${action}`, {
        method: 'PATCH',
        ...(Object.keys(body).length ? { body: JSON.stringify(body) } : {}),
      })
      setNotice(action === 'checkin' ? `${guest.name} checked in.` : action === 'checkout' ? `${guest.name} checked out.` : 'Guest booking cancelled.')
      reload()
      return true
    } catch (requestError) {
      setErrorMessage(requestError.message)
      return false
    }
  }

  function startGuestCheckIn(session) {
    if (Number(session.price) > 0 && session.payment_status !== 'paid') {
      setCheckInSession(session)
      return
    }
    updateGuest(session, 'checkin')
  }

  async function confirmGuestCheckIn(paymentMethod) {
    if (!checkInSession) return
    setProcessingPayment(true)
    const success = await updateGuest(checkInSession, 'checkin', { payment_method: paymentMethod })
    setProcessingPayment(false)
    if (success) setCheckInSession(null)
  }

  function handleServiceChange(event) {
    const nextService = event.target.value
    setServiceType(nextService)
    setSelectedRoom(nextService === 'massage' ? MASSAGE_ROOMS[0] : SAUNA_ROOMS[0])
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

      <Panel title="Add a guest visit" detail="Choose the package and when payment will be collected." className="form-panel guest-form-panel">
        <form className="form-grid guest-form" onSubmit={bookGuest}>
          <label>Guest name<input name="name" required maxLength="100" placeholder="Full name" /></label>
          <label>Phone number<input name="phone" type="tel" maxLength="40" placeholder="Optional contact number" /></label>
          <label>Email<input name="email" type="email" maxLength="254" placeholder="Optional email address" /></label>
          <label>Package<select name="service_type" value={serviceType} onChange={handleServiceChange}>{SESSION_SERVICES.map((service) => <option key={service.value} value={service.value}>{service.label}</option>)}</select></label>
          <label>{serviceType === 'massage' ? 'Massage room' : 'Steam room'}<select name="room" value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)}>{(serviceType === 'massage' ? MASSAGE_ROOMS : SAUNA_ROOMS).map((room) => <option key={room}>{room}</option>)}</select></label>
          {serviceType === 'full_package' && <label>Included massage room<input name="massage_room" value={selectedRoom.endsWith('Male') ? MASSAGE_ROOMS[0] : MASSAGE_ROOMS[1]} readOnly /></label>}
          <label>Visit starts<input name="scheduled_start" type="datetime-local" required /></label>
          <label>Session price (KES)<input name="price" type="number" min="0" step="1" required placeholder="Enter amount" /></label>
          <label>Payment timing<select name="payment_timing" defaultValue="checkin"><option value="booking">Pay at booking</option><option value="checkin">Pay at check-in</option></select></label>
          <label>Payment method<select name="payment_method" defaultValue="cash"><option value="cash">Cash</option><option value="card">Card</option><option value="mobile">Mobile money</option><option value="bank_transfer">Bank transfer</option></select></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><UserRoundPlus size={16} />Add guest</button></div>
        </form>
      </Panel>

      <Panel title="Guest schedule" detail={`${visibleGuests.length} visits`} action={<label className="date-field"><span>Date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : visibleGuests.length ? <div className="table-scroll"><table>
          <thead><tr><th>Guest</th><th>Visit</th><th>Package</th><th>Room(s)</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{visibleGuests.map((session) => {
            const guest = getGuestDetails(session)
            return <tr key={session.id}>
              <td><strong>{guest.name}</strong>{(guest.email || guest.phone) && <small className="table-subline">{guest.email || guest.phone}</small>}</td>
              <td><strong>{formatDate(session.scheduled_start, { hour: 'numeric', minute: '2-digit' })}</strong><small className="table-subline">until {formatDate(session.scheduled_end, { hour: 'numeric', minute: '2-digit' })}</small></td>
              <td>{SESSION_SERVICES.find((service) => service.value === session.service_type)?.label || 'Sauna session'}</td>
              <td>{session.room}{session.massage_room && <small className="table-subline">+ {session.massage_room}</small>}</td>
              <td><strong>{formatMoney(session.price ?? guest.price)}</strong><small className="table-subline"><StatusBadge value={session.payment_status} /></small></td><td><StatusBadge value={session.status} /></td>
              <td className="row-actions">
                {session.status === 'scheduled' && <button className="icon-button" aria-label={`Check in ${guest.name}`} title={session.payment_status === 'paid' ? 'Check in guest' : `Collect ${formatMoney(session.price)} and check in`} onClick={() => startGuestCheckIn(session)}><Check size={16} /></button>}
                {session.status === 'active' && <button className="icon-button" aria-label={`Check out ${guest.name}`} title="Check out guest" onClick={() => updateGuest(session, 'checkout')}><LogOut size={16} /></button>}
                {session.status === 'scheduled' && new Date(session.scheduled_start) > new Date() && <button className="icon-button" aria-label={`Send reminder to ${guest.name}`} title="Send appointment reminder" onClick={() => notifyGuest(session, 'upcoming')}><BellRing size={16} /></button>}
                {session.status === 'scheduled' && new Date(session.scheduled_end) <= new Date() && <button className="icon-button icon-danger" aria-label={`Mark ${guest.name} missed and notify`} title="Mark missed and notify guest" onClick={() => notifyGuest(session, 'missed')}><MailWarning size={16} /></button>}
                {session.status === 'scheduled' && <button className="icon-button icon-danger" aria-label={`Cancel ${guest.name} visit`} title="Cancel booking" onClick={() => updateGuest(session, 'cancel')}><X size={16} /></button>}
              </td>
            </tr>
          })}</tbody>
        </table></div> : <EmptyState title="No guest visits on this date" detail="Add a guest visit above or select another date." />}
      </Panel>
      {checkInSession && <PaymentDialog session={checkInSession} saving={processingPayment} onCancel={() => setCheckInSession(null)} onConfirm={confirmGuestCheckIn} />}
    </div>
  )
}