import { useState } from 'react'
import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, LoadingState, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Alerts() {
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data: alerts, loading, error, reload } = useResource('/alerts')
  const unreadCount = alerts?.filter((alert) => !alert.is_read).length || 0

  async function runAction(path, method = 'PATCH') {
    setNotice('')
    setErrorMessage('')
    try {
      await request(path, { method, ...(method === 'PATCH' && path.endsWith('read-all') ? { body: JSON.stringify({}) } : {}) })
      setNotice(method === 'DELETE' ? 'Alert removed.' : 'Alert status updated.')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Updates" title="Alerts" description="Member notices and operational signals in one place." action={<button className="button button-secondary" disabled={!unreadCount} onClick={() => runAction('/alerts/read-all')}><CheckCheck size={16} />Mark all read</button>} />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>
      <Panel title="Alert inbox" detail={`${unreadCount} unread · ${alerts?.length || 0} total`}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : alerts?.length ? <div className="alert-list">{alerts.map((alert) => (
          <article className={`alert-row${alert.is_read ? '' : ' alert-unread'}`} key={alert.id}>
            <span className="alert-mark"><Bell size={17} /></span>
            <div className="alert-copy"><div className="alert-title-line"><strong>{alert.title}</strong><StatusBadge value={alert.type} /></div><p>{alert.message}</p><small>{alert.recipient_name || alert.recipient_type || 'Operations'} · {formatDate(alert.created_at, { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
            <div className="alert-actions">{!alert.is_read && <button className="icon-button" title="Mark as read" aria-label="Mark as read" onClick={() => runAction(`/alerts/${alert.id}/read`)}><CheckCheck size={16} /></button>}<button className="icon-button icon-danger" title="Delete alert" aria-label="Delete alert" onClick={() => runAction(`/alerts/${alert.id}`, 'DELETE')}><Trash2 size={16} /></button></div>
          </article>
        ))}</div> : <EmptyState title="You're all caught up" detail="New alerts will appear in this inbox." />}
      </Panel>
    </div>
  )
}