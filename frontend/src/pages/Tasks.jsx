import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { EmptyState, ErrorState, formatDate, LoadingState, Notice, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Tasks() {
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const { data: tasks, loading, error, reload } = useResource('/tasks')
  const openCount = tasks?.filter((task) => task.status !== 'done').length || 0

  async function addTask(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    try {
      await request('/tasks', { method: 'POST', body: JSON.stringify(fields) })
      form.reset()
      setShowForm(false)
      setNotice('Task added to the staff list.')
      setErrorMessage('')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function updateTask(id, changes) {
    try {
      await request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
      setNotice(changes.status === 'done' ? 'Task marked complete.' : 'Task updated.')
      setErrorMessage('')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  async function deleteTask(id) {
    try {
      await request(`/tasks/${id}`, { method: 'DELETE' })
      setNotice('Task removed.')
      setErrorMessage('')
      reload()
    } catch (requestError) {
      setErrorMessage(requestError.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Team operations" title="Staff tasks" description="A practical checklist for today's care and maintenance." action={<button className="button button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={17} />Add task</button>} />
      <Notice tone="success">{notice}</Notice><Notice>{errorMessage}</Notice>
      {showForm && <Panel title="New task" detail="Add an owner, a due date, and a priority." className="form-panel">
        <form className="form-grid" onSubmit={addTask}>
          <label className="field-wide">Task<input name="title" required placeholder="What needs doing?" /></label>
          <label>Priority<select name="priority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <label>Assigned to<input name="assigned_to" placeholder="Staff name" /></label>
          <label>Due date<input type="date" name="due_date" /></label>
          <label>Description<input name="description" placeholder="Optional detail" /></label>
          <div className="form-actions"><button className="button button-primary" type="submit"><Plus size={16} />Create task</button><button className="button button-quiet" type="button" onClick={() => setShowForm(false)}>Cancel</button></div>
        </form>
      </Panel>}
      <Panel title="Task list" detail={`${openCount} open · ${tasks?.length || 0} total`}>
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? <LoadingState /> : tasks?.length ? <div className="task-list">{tasks.map((task) => (
          <article className={`task-row${task.status === 'done' ? ' task-done' : ''}`} key={task.id}>
            <button className={`task-check${task.status === 'done' ? ' is-checked' : ''}`} aria-label={task.status === 'done' ? 'Reopen task' : 'Complete task'} onClick={() => updateTask(task.id, { status: task.status === 'done' ? 'pending' : 'done' })}>{task.status === 'done' && <Check size={15} />}</button>
            <div className="task-copy"><strong>{task.title}</strong>{task.description && <p>{task.description}</p>}<small>{task.assigned_to || 'Unassigned'} · Due {formatDate(task.due_date)}</small></div>
            <StatusBadge value={task.priority} />
            <select className="inline-select task-status-select" aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => updateTask(task.id, { status: event.target.value })}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="done">Done</option></select>
            <button className="icon-button icon-danger" aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => deleteTask(task.id)}><Trash2 size={16} /></button>
          </article>
        ))}</div> : <EmptyState title="The task list is clear" detail="Create a task when something needs attention." />}
      </Panel>
    </div>
  )
}