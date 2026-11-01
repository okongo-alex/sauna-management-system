import { useState } from 'react'
import { AlertCircle, CreditCard, LoaderCircle, X } from 'lucide-react'

export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  )
}

export function Panel({ title, detail, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-header">
          <div>
            {title && <h2>{title}</h2>}
            {detail && <p>{detail}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Metric({ label, value, note, icon: Icon, tone = 'green' }) {
  return (
    <article className={`metric metric-${tone}`}>
      <div className="metric-topline">
        <span>{label}</span>
        {Icon && <Icon size={18} aria-hidden="true" />}
      </div>
      <strong>{value ?? '—'}</strong>
      {note && <small>{note}</small>}
    </article>
  )
}

export function StatusBadge({ value }) {
  const normalized = String(value || 'unknown').toLowerCase().replaceAll('_', ' ')
  const tone = normalized.includes('active') || normalized === 'operational' || normalized === 'completed' || normalized === 'done'
    ? 'good'
    : normalized.includes('urgent') || normalized.includes('maintenance') || normalized.includes('overdue') || normalized.includes('no show')
      ? 'warning'
      : normalized.includes('cancel') || normalized.includes('suspend') || normalized.includes('failed')
        ? 'muted'
        : 'neutral'

  return <span className={`status-badge status-${tone}`}>{normalized}</span>
}

export function LoadingState({ label = 'Loading records' }) {
  return <div className="state-message"><LoaderCircle className="spin" size={18} />{label}</div>
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-message state-error" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
      {onRetry && <button className="text-button" onClick={onRetry}>Retry</button>}
    </div>
  )
}

export function EmptyState({ title = 'Nothing here yet', detail = 'New records will appear here.' }) {
  return <div className="empty-state"><strong>{title}</strong><span>{detail}</span></div>
}

export function Notice({ children, tone = 'error' }) {
  if (!children) return null
  return <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function formatMoney(amount) {
  return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(Number(amount || 0))
}

export function formatDate(value, options = { dateStyle: 'medium' }) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en', options).format(date)
}

export function localDate(value = new Date()) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

export function PaymentDialog({ session, onCancel, onConfirm, saving = false }) {
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const packageName = session.service_type === 'full_package'
    ? 'Full package · Sauna + massage'
    : session.service_type === 'massage'
      ? 'Massage session'
      : 'Sauna session'

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title">
        <div className="payment-dialog-header">
          <div><p className="eyebrow">Front desk / Check-in</p><h2 id="payment-dialog-title">Collect session payment</h2></div>
          <button type="button" className="icon-button" aria-label="Close payment dialog" onClick={onCancel}><X size={17} /></button>
        </div>
        <div className="payment-dialog-info">
          <span>{packageName}</span>
          <strong>{formatMoney(session.price)}</strong>
        </div>
        <label className="payment-method-field">Payment method
          <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="mobile">Mobile money</option>
            <option value="bank_transfer">Bank transfer</option>
          </select>
        </label>
        <div className="payment-dialog-actions">
          <button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button>
          <button type="button" className="button button-primary" disabled={saving} onClick={() => onConfirm(paymentMethod)}><CreditCard size={15} />{saving ? 'Processing…' : 'Pay & check in'}</button>
        </div>
      </section>
    </div>
  )
}