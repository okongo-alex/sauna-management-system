import { useState } from 'react'
import { Plus, Wrench } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, LoadingState, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Equipment() {
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data: equipment, loading, error, reload } = useResource('/equipment')

  async function addEquipment(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    try {
      await request('/equipment', { method: 'POST', body: JSON.stringify(fields) })
      form.reset()
      setShowForm(false)
      setNotice('Equipment added to the register.')
      setErrorMessage('')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function updateStatus(item, status) {
    try {
      await request(`/equipment/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(status === 'operational' ? { last_serviced: new Date().toISOString().slice(0, 10) } : {}) }) })
      setNotice(`${item.name} marked ${status.replace('_', ' ')}.`)
      setErrorMessage('')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Facilities" title="Equipment" description="Room and equipment readiness across the sauna." action={<button className="button button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={17} />Add equipment</button>} />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>
      {showForm && <Panel title="Register equipment" detail="Track an asset or room in the facilities register." className="form-panel">
        <form className="form-grid" onSubmit={addEquipment}>
          <label>Name<input name="name" required placeholder="Equipment or room name" /></label>
          <label>Type<select name="type"><option value="room">Room</option><option value="heater">Heater</option><option value="equipment">Other equipment</option></select></label>
          <label>Location<input name="location" placeholder="Floor or room" /></label>
          <label>Status<select name="status"><option value="operational">Operational</option><option value="maintenance">Maintenance</option><option value="out_of_order">Out of order</option></select></label>
          <label className="field-wide">Notes<textarea name="notes" rows="2" placeholder="Service or operating notes" /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><Wrench size={16} />Save equipment</button></div>
        </form>
      </Panel>}
      <Panel title="Asset register" detail={`${equipment?.length || 0} items`}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : equipment?.length ? <div className="table-scroll"><table>
          <thead><tr><th>Asset</th><th>Type</th><th>Location</th><th>Last serviced</th><th>Status</th><th>Update</th></tr></thead>
          <tbody>{equipment.map((item) => <tr key={item.id}>
            <td><strong>{item.name}</strong>{item.notes && <small className="table-subline">{item.notes}</small>}</td><td className="capitalize">{item.type}</td><td>{item.location || '—'}</td><td>{formatDate(item.last_serviced)}</td><td><StatusBadge value={item.status} /></td>
            <td><select className="inline-select" aria-label={`Update ${item.name} status`} value={item.status} onChange={(event) => updateStatus(item, event.target.value)}><option value="operational">Operational</option><option value="maintenance">Maintenance</option><option value="out_of_order">Out of order</option></select></td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No equipment registered" detail="Add rooms and assets to start tracking readiness." />}
      </Panel>
    </div>
  )
}