import { useState } from 'react'
import { BellRing, CalendarPlus, Check, Clock3, LogOut, MailWarning, X } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { MASSAGE_ROOMS, SAUNA_ROOMS, SESSION_SERVICES } from '../lib/rooms'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, localDate, Notice, PageHeader, Panel, PaymentDialog, StatusBadge } from '../components/Shared'

export default function Sessions() {
  const [date, setDate] = useState(localDate())
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [bookingType, setBookingType] = useState('guest')
  const [serviceType, setServiceType] = useState('sauna')
  const [selectedRoom, setSelectedRoom] = useState(SAUNA_ROOMS[0])
  const [checkInSession, setCheckInSession] = useState(null)
  const [processingPayment, setProcessingPayment] = useState(false)
  const { data: sessions, loading, error, reload } = useResource(`/sessions?date=${date}`)
  const { data: membersData } = useResource('/members?limit=100')

  async function updateSession(id, action, body = {}) {
    setNotice('')
    setErrorMessage('')
    try {
      await request(`/sessions/${id}/${action}`, { method: 'PATCH', body: JSON.stringify(body) })
      setNotice(action === 'checkin' ? 'Member checked in.' : action === 'checkout' ? 'Session checked out.' : 'Session cancelled.')
      reload()
      return true
    } catch (requestError) {
      setErrorMessage(requestError.message)
      return false
    }
  }

  function shouldCollectPayment(session) {
    return !session.member_id && Number(session.price) > 0 && session.payment_status !== 'paid'
  }

  function startCheckIn(session) {
    if (shouldCollectPayment(session)) {
      setCheckInSession(session)
      return
    }
    updateSession(session.id, 'checkin')
  }

  async function confirmCheckIn(paymentMethod) {
    if (!checkInSession) return
    setProcessingPayment(true)
    const success = await updateSession(checkInSession.id, 'checkin', { payment_method: paymentMethod })
    setProcessingPayment(false)
    if (success) setCheckInSession(null)
  }

  function handleServiceChange(event) {
    const nextService = event.target.value
    setServiceType(nextService)
    setSelectedRoom(nextService === 'massage' ? MASSAGE_ROOMS[0] : SAUNA_ROOMS[0])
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
    const guest = bookingType === 'guest' ? {
      name: fields.guest_name.trim(),
      email: fields.guest_email.trim(),
      phone: fields.guest_phone.trim(),
      price: Number(fields.price),
    } : null
    setNotice('')
    setErrorMessage('')
    try {
      await request('/sessions', { method: 'POST', body: JSON.stringify({
        member_id: bookingType === 'member' ? fields.member_id : null,
        room: fields.room,
        massage_room: fields.massage_room || null,
        service_type: fields.service_type,
        price: Number(fields.price),
        pay_at_booking: fields.payment_timing === 'booking',
        payment_method: fields.payment_method,
        scheduled_start: start.toISOString(),
        scheduled_end: end.toISOString(),
        ...(guest ? { notes: `guest:${JSON.stringify(guest)}` } : {}),
      }) })
      form.reset()
      setBookingType('guest')
      setServiceType('sauna')
      setSelectedRoom(SAUNA_ROOMS[0])
      const clientName = guest?.name || membersData?.data?.find((member) => member.id === fields.member_id)?.name || 'Member'
      setNotice(fields.payment_timing === 'booking' ? `Session booked for ${clientName}; payment recorded.` : `Session booked for ${clientName}; payment is due at check-in.`)
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Front desk" title="Sessions" description="Book for an existing member or any guest, with no membership required." />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>

      <Panel title="Book a session" detail="Bookings are one hour; room conflicts are checked automatically." className="form-panel">
        <form className="form-grid session-form" onSubmit={bookSession}>
          <label>Booking for<select name="booking_type" value={bookingType} onChange={(event) => setBookingType(event.target.value)}><option value="guest">Guest / non-member</option><option value="member">Existing member</option></select></label>
          {bookingType === 'member' ? <label>Member<select name="member_id" required defaultValue=""><option value="" disabled>Select a member</option>{(membersData?.data || []).map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label> : <>
            <label>Guest name<input name="guest_name" required maxLength="100" placeholder="Full name" /></label>
            <label>Guest email<input name="guest_email" type="email" maxLength="254" placeholder="Optional email" /></label>
            <label>Guest phone<input name="guest_phone" type="tel" maxLength="40" placeholder="Optional phone number" /></label>
          </>}
          <label>Package<select name="service_type" value={serviceType} onChange={handleServiceChange}>{SESSION_SERVICES.map((service) => <option key={service.value} value={service.value}>{service.label}</option>)}</select></label>
          <label>{serviceType === 'massage' ? 'Massage room' : 'Steam room'}<select name="room" value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)}>{(serviceType === 'massage' ? MASSAGE_ROOMS : SAUNA_ROOMS).map((room) => <option key={room}>{room}</option>)}</select></label>
          {serviceType === 'full_package' && <label>Included massage room<input name="massage_room" value={selectedRoom.endsWith('Male') ? MASSAGE_ROOMS[0] : MASSAGE_ROOMS[1]} readOnly /></label>}
          <label>Session price (KES)<input name="price" type="number" min="0" step="1" required placeholder="Enter amount" /></label>
          <label>Payment timing<select name="payment_timing" defaultValue="checkin"><option value="booking">Pay at booking</option><option value="checkin">Pay at check-in</option></select></label>
          <label>Payment method<select name="payment_method" defaultValue="cash"><option value="cash">Cash</option><option value="card">Card</option><option value="mobile">Mobile money</option><option value="bank_transfer">Bank transfer</option></select></label>
          <label className="field-wide">Start time<input type="datetime-local" name="scheduled_start" required /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><CalendarPlus size={16} />Book session</button></div>
        </form>
      </Panel>

      <Panel title="Session schedule" detail={`${sessions?.length || 0} bookings`} action={<label className="date-field"><span>Date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : sessions?.length ? <div className="table-scroll"><table>
          <thead><tr><th>Time</th><th>Member</th><th>Package</th><th>Room(s)</th><th>Payment</th><th>Status</th><th className="action-column">Actions</th></tr></thead>
          <tbody>{sessions.map((session) => <tr key={session.id}>
            <td><strong>{formatDate(session.scheduled_start, { hour: 'numeric', minute: '2-digit' })}</strong><small className="table-subline">until {formatDate(session.scheduled_end, { hour: 'numeric', minute: '2-digit' })}</small></td>
            <td>{session.member_name || 'Walk-in'}</td><td>{SESSION_SERVICES.find((service) => service.value === session.service_type)?.label || 'Sauna session'}</td>
            <td>{session.room}{session.massage_room && <small className="table-subline">+ {session.massage_room}</small>}</td>
            <td><strong>{formatMoney(session.price)}</strong><small className="table-subline"><StatusBadge value={session.payment_status} /></small></td><td><StatusBadge value={session.status} /></td>
            <td className="row-actions">
              {session.status === 'scheduled' && <button className="icon-button" aria-label="Check in" title={shouldCollectPayment(session) ? `Collect ${formatMoney(session.price)} and check in` : 'Check in'} onClick={() => startCheckIn(session)}><Check size={16} /></button>}
              {session.status === 'active' && <button className="icon-button" aria-label="Check out" title="Check out" onClick={() => updateSession(session.id, 'checkout')}><LogOut size={16} /></button>}
              {session.status === 'scheduled' && new Date(session.scheduled_start) > new Date() && <button className="icon-button" aria-label="Send appointment reminder" title="Send appointment reminder" onClick={() => notifyClient(session, 'upcoming')}><BellRing size={16} /></button>}
              {session.status === 'scheduled' && new Date(session.scheduled_end) <= new Date() && <button className="icon-button icon-danger" aria-label="Mark missed and notify client" title="Mark missed and notify client" onClick={() => notifyClient(session, 'missed')}><MailWarning size={16} /></button>}
              {session.status === 'scheduled' && <button className="icon-button icon-danger" aria-label="Cancel session" title="Cancel session" onClick={() => updateSession(session.id, 'cancel')}><X size={16} /></button>}
              {session.status === 'scheduled' && <span className="row-action-hint"><Clock3 size={13} />Ready</span>}
            </td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No sessions on this date" detail="Choose another day or create a booking above." />}
      </Panel>
      {checkInSession && <PaymentDialog session={checkInSession} saving={processingPayment} onCancel={() => setCheckInSession(null)} onConfirm={confirmCheckIn} />}
    </div>
  )
}