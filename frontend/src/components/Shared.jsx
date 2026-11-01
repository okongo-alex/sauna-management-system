import { AlertCircle, LoaderCircle } from 'lucide-react'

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