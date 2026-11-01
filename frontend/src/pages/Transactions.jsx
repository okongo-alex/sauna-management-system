import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Plus, TrendingUp } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, Metric, Notice, PageHeader, Panel } from '../components/Shared'

export default function Transactions() {
  const [type, setType] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data, loading, error, reload } = useResource(`/transactions?limit=100${type ? `&type=${type}` : ''}`)
  const { data: grossTotals, error: grossTotalsError, reload: reloadGrossTotals } = useResource('/transactions/gross-totals')
  const { data: membersData } = useResource('/members?limit=100')
  const rows = data?.data || []

  async function addTransaction(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    fields.amount = Number(fields.amount)
    if (!fields.member_id) delete fields.member_id
    setNotice('')
    setErrorMessage('')
    try {
      await request('/transactions', { method: 'POST', body: JSON.stringify(fields) })
      form.reset()
      setShowForm(false)
      setNotice('Transaction recorded.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Finance" title="Transactions" description="Revenue and refunds recorded across the club." action={<button className="button button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={17} />Record transaction</button>} />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>
      {grossTotalsError && <ErrorState message={grossTotalsError} onRetry={reloadGrossTotals} />}
      {grossTotals && <div className="metric-grid finance-period-grid">
        <Metric label="Gross today" value={formatMoney(grossTotals.daily.gross)} note={`${grossTotals.daily.count} completed · ${formatMoney(grossTotals.daily.refunds)} refunds`} icon={CalendarDays} />
        <Metric label="Gross this month" value={formatMoney(grossTotals.monthly.gross)} note={`${grossTotals.monthly.count} completed · ${formatMoney(grossTotals.monthly.refunds)} refunds`} icon={TrendingUp} tone="orange" />
        <Metric label="Gross this year" value={formatMoney(grossTotals.yearly.gross)} note={`${grossTotals.yearly.count} completed · ${formatMoney(grossTotals.yearly.refunds)} refunds`} icon={ArrowUpRight} tone="blue" />
      </div>}
      <div className="metric-grid metric-grid-compact">
        <Metric label="Recorded revenue" value={formatMoney(data?.totals?.total_revenue)} note="Completed payments" icon={ArrowUpRight} />
        <Metric label="Refunds" value={formatMoney(data?.totals?.total_refunds)} note="Completed refunds" icon={ArrowDownLeft} tone="orange" />
        <Metric label="Transactions" value={data?.totals?.count ?? '—'} note="Across all recorded activity" icon={Plus} tone="blue" />
      </div>

      {showForm && <Panel title="New transaction" detail="Amounts are recorded in Kenyan shillings." className="form-panel">
        <form className="form-grid" onSubmit={addTransaction}>
          <label>Type<select name="type"><option value="payment">Payment</option><option value="refund">Refund</option></select></label>
          <label>Category<select name="category"><option value="membership">Membership</option><option value="session">Session</option><option value="retail">Retail</option><option value="other">Other</option></select></label>
          <label>Amount (KES)<input name="amount" type="number" min="1" step="1" required placeholder="0" /></label>
          <label>Member<select name="member_id" defaultValue=""><option value="">Walk-in / not linked</option>{(membersData?.data || []).map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label>
          <label>Payment method<select name="payment_method"><option value="card">Card</option><option value="cash">Cash</option><option value="mobile">Mobile money</option><option value="other">Other</option></select></label>
          <label>Description<input name="description" placeholder="Optional reference" /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><Plus size={16} />Save transaction</button><button className="button button-quiet" type="button" onClick={() => setShowForm(false)}>Cancel</button></div>
        </form>
      </Panel>}

      <Panel title="Activity ledger" detail={`${rows.length} records shown`} action={<label className="select-filter"><span>Type</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="">All activity</option><option value="payment">Payments</option><option value="refund">Refunds</option></select></label>}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : rows.length ? <div className="table-scroll"><table>
          <thead><tr><th>Entry</th><th>Member</th><th>Method</th><th>Date</th><th>Status</th><th className="numeric">Amount</th></tr></thead>
          <tbody>{rows.map((transaction) => <tr key={transaction.id}>
            <td><strong>{transaction.description || transaction.category}</strong><small className="table-subline">{transaction.category} · {transaction.type}</small></td>
            <td>{transaction.member_name || 'Walk-in'}</td><td>{transaction.payment_method || '—'}</td><td>{formatDate(transaction.logged_at)}</td><td><span className={`status-badge ${transaction.status === 'completed' ? 'status-good' : 'status-neutral'}`}>{transaction.status}</span></td><td className="numeric">{formatMoney(transaction.amount)}</td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No transactions found" detail="Recorded payments and refunds will appear here." />}
      </Panel>
    </div>
  )
}