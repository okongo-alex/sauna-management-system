import { useState } from 'react'
import { BellRing, Check, Clock3, LogOut, MailWarning, UserRoundCheck } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { MASSAGE_ROOMS, SAUNA_ROOMS, SESSION_SERVICES } from '../lib/rooms'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, localDate, Notice, PageHeader, Panel, PaymentDialog, StatusBadge } from '../components/Shared'

function getGuestDetails(session) {
  if (!session.notes?.startsWith('guest:')) return { name: 'Walk-in guest', email: '', phone: '' }
  try {
    return JSON.parse(session.notes.slice(6))
  } catch {
    return { name: 'Walk-in guest', email: '', phone: '' }
  }
}

export default function CheckIn() {
  const [serviceType, setServiceType] = useState('sauna')
  const [selectedRoom, setSelectedRoom] = useState(SAUNA_ROOMS[0])
  const [memberSearch, setMemberSearch] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [checkInSession, setCheckInSession] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const today = localDate()
  const { data: sessions, loading, error, reload } = useResource(`/sessions?date=${today}`)
  const { data: membersData } = useResource('/members?limit=100')
  const matchedMembers = memberSearch.trim()
    ? (membersData?.data || []).filter((member) => member.name.toLowerCase().includes(memberSearch.trim().toLowerCase()))
    : []
  const selectedMember = (membersData?.data || []).find((member) => member.id === selectedMemberId) || null
  const todaysSessions = sessions || []
  const waitingCount = todaysSessions.filter((session) => session.status === 'scheduled').length
  const activeCount = todaysSessions.filter((session) => session.status === 'active').length

  function handleServiceChange(event) {
    const nextService = event.target.value
    setServiceType(nextService)
    setSelectedRoom(nextService === 'massage' ? MASSAGE_ROOMS[0] : SAUNA_ROOMS[0])
  }

  function shouldCollectPayment(session) {
    return !session.member_id && Number(session.price) > 0 && session.payment_status !== 'paid'
  }

  async function checkIn(session, paymentMethod = 'cash') {
    setActionError('')
    try {
      await request(`/sessions/${session.id}/checkin`, {
        method: 'PATCH',
        body: JSON.stringify({ payment_method: paymentMethod }),
      })
      const clientName = session.member_name || getGuestDetails(session).name || 'Guest'
      setNotice(`${clientName} checked in${shouldCollectPayment(session) ? `; ${formatMoney(session.price)} payment recorded` : ''}.`)
      reload()
      return true
    } catch (requestError) {
      setActionError(requestError.message)
      reload()
      return false
    }
  }

  function startCheckIn(session) {
    if (shouldCollectPayment(session)) {
      setCheckInSession(session)
      return
    }
    checkIn(session)
  }

  async function confirmPayment(paymentMethod) {
    if (!checkInSession) return
    setProcessing(true)
    const success = await checkIn(checkInSession, paymentMethod)
    setProcessing(false)
    if (success) setCheckInSession(null)
  }

  async function registerArrival(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const member = selectedMember || (matchedMembers[0] ?? null)
    const price = Number(fields.price || 0)
    const start = new Date()
    const end = new Date(start.getTime() + 60 * 60 * 1000)
    const guest = !member ? {
      name: fields.guest_name.trim(),
      email: fields.guest_email.trim(),
      phone: fields.guest_phone.trim(),
      price,
    } : null

    setNotice('')
    setActionError('')
    try {
      const session = await request('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          member_id: member ? member.id : null,
          room: fields.room,
          massage_room: fields.massage_room || null,
          service_type: serviceType,
          price,
          pay_at_booking: false,
          scheduled_start: start.toISOString(),
          scheduled_end: end.toISOString(),
          ...(guest ? { notes: `guest:${JSON.stringify(guest)}` } : {}),
        }),
      })
      const clientName = guest?.name || member?.name || 'Member'
      const checkedIn = await checkIn({ ...session, member_name: clientName }, guest ? fields.payment_method : 'cash')
      if (checkedIn) {
        form.reset()
        setMemberSearch('')
        setSelectedMemberId('')
        setServiceType('sauna')
        setSelectedRoom(SAUNA_ROOMS[0])
      }
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  async function updateSession(session, action) {
    setNotice('')
    setActionError('')
    try {
      if (action === 'notify-missed') {
        const result = await request(`/sessions/${session.id}/notify`, {
          method: 'POST',
          body: JSON.stringify({ type: 'missed' }),
        })
        setNotice(result.message)
      } else {
        await request(`/sessions/${session.id}/checkout`, { method: 'PATCH' })
        setNotice('Session checked out.')
      }
      reload()
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Front desk / Arrivals" title="Check-in" description="Check in members or guests and record the selected sauna or massage package." />
      <Notice tone="success">{notice}</Notice><Notice>{actionError}</Notice>

      <div className="metric-grid metric-grid-compact checkin-metrics">
        <article className="metric"><div className="metric-topline"><span>Waiting to check in</span><Clock3 size={17} /></div><strong>{waitingCount}</strong></article>
        <article className="metric metric-orange"><div className="metric-topline"><span>Currently in session</span><UserRoundCheck size={17} /></div><strong>{activeCount}</strong></article>
        <article className="metric metric-blue"><div className="metric-topline"><span>Arrivals today</span><Check size={17} /></div><strong>{todaysSessions.length}</strong></article>
      </div>

      <Panel title="New arrival" detail="Create a one-hour visit and check in immediately. Payment is recorded at check-in." className="form-panel checkin-form-panel">
        <form className="form-grid session-form checkin-form" onSubmit={registerArrival}>
          <label>Search existing member<input type="search" value={memberSearch} onChange={(event) => {
            setMemberSearch(event.target.value)
            if (selectedMemberId) {
              setSelectedMemberId('')
            }
          }} placeholder="Type a member name" list="member-search-suggestions" /></label>
          <datalist id="member-search-suggestions">{(membersData?.data || []).map((member) => <option value={member.name} key={member.id} />)}</datalist>
          {memberSearch.trim() && matchedMembers.length > 0 && !selectedMember && <div className="member-search-results" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', gridColumn: '1 / -1' }}>
            {matchedMembers.slice(0, 6).map((member) => <button key={member.id} type="button" className="button button-secondary" onClick={() => {
              setSelectedMemberId(member.id)
              setMemberSearch(member.name)
            }}>{member.name}</button>)}
          </div>}
          {selectedMember && <div className="selected-member" style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
            <strong>Selected member: {selectedMember.name}</strong>
            <button type="button" className="button button-secondary" onClick={() => {
              setSelectedMemberId('')
              setMemberSearch('')
            }}>Use guest instead</button>
          </div>}
          {!selectedMember && <>
            <label>Guest name<input name="guest_name" required maxLength="100" placeholder="Full name" /></label>
            <label>Guest email<input name="guest_email" type="email" maxLength="254" placeholder="Optional email" /></label>
            <label>Guest phone<input name="guest_phone" type="tel" maxLength="40" placeholder="Optional phone number" /></label>
          </>}
          <label>Package<select name="service_type" value={serviceType} onChange={handleServiceChange}>{SESSION_SERVICES.map((service) => <option key={service.value} value={service.value}>{service.label}</option>)}</select></label>
          <label>{serviceType === 'massage' ? 'Massage room' : 'Steam room'}<select name="room" value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)}>{(serviceType === 'massage' ? MASSAGE_ROOMS : SAUNA_ROOMS).map((room) => <option key={room}>{room}</option>)}</select></label>
          {serviceType === 'full_package' && <label>Included massage room<input name="massage_room" value={selectedRoom.endsWith('Male') ? MASSAGE_ROOMS[0] : MASSAGE_ROOMS[1]} readOnly /></label>}
          {!selectedMember && <label>Session price (KES)<input name="price" type="number" min="0" step="1" required placeholder="Enter amount" /></label>}
          {!selectedMember && <label>Payment method<select name="payment_method" defaultValue="cash"><option value="cash">Cash</option><option value="card">Card</option><option value="mobile">Mobile money</option><option value="bank_transfer">Bank transfer</option></select></label>}
          <div className="form-actions"><button className="button button-primary" type="submit"><UserRoundCheck size={16} />{selectedMember ? 'Check in member' : 'Check in & record payment'}</button></div>
        </form>
      </Panel>

      <Panel title="Today's arrivals" detail={`${todaysSessions.length} appointments`}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : todaysSessions.length ? <div className="table-scroll"><table>
          <thead><tr><th>Client</th><th>Time</th><th>Package</th><th>Room(s)</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{todaysSessions.map((session) => {
            const guest = !session.member_id ? getGuestDetails(session) : null
            const clientName = session.member_name || guest?.name || 'Guest'
            return <tr key={session.id}>
              <td><strong>{clientName}</strong>{guest?.email && <small className="table-subline">{guest.email}</small>}</td>
              <td>{formatDate(session.scheduled_start, { hour: 'numeric', minute: '2-digit' })}</td>
              <td>{SESSION_SERVICES.find((service) => service.value === session.service_type)?.label || 'Sauna session'}</td>
              <td>{session.room}{session.massage_room && <small className="table-subline">+ {session.massage_room}</small>}</td>
              <td><strong>{formatMoney(session.price)}</strong><small className="table-subline"><StatusBadge value={session.payment_status} /></small></td>
              <td><StatusBadge value={session.status} /></td>
              <td className="row-actions">
                {session.status === 'scheduled' && <button className="icon-button" title={shouldCollectPayment(session) ? `Collect ${formatMoney(session.price)} and check in` : 'Check in'} aria-label={`Check in ${clientName}`} onClick={() => startCheckIn(session)}><Check size={16} /></button>}
                {session.status === 'active' && <button className="icon-button" title="Check out" aria-label={`Check out ${clientName}`} onClick={() => updateSession(session, 'checkout')}><LogOut size={16} /></button>}
                {session.status === 'scheduled' && new Date(session.scheduled_end) <= new Date() && <button className="icon-button icon-danger" title="Mark missed and notify" aria-label={`Mark ${clientName} missed`} onClick={() => updateSession(session, 'notify-missed')}><MailWarning size={16} /></button>}
              </td>
            </tr>
          })}</tbody>
        </table></div> : <EmptyState title="No arrivals today" detail="New walk-ins and booked appointments will appear here." />}
      </Panel>
      {checkInSession && <PaymentDialog session={checkInSession} saving={processing} onCancel={() => setCheckInSession(null)} onConfirm={confirmPayment} />}
    </div>
  )
}