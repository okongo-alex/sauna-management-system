import { useResource } from '../lib/api'
import { NavLink } from 'react-router-dom'
import { Activity, ArrowUpRight, Bell, CalendarDays, CheckCircle2, CircleDollarSign, LayoutDashboard, LogIn, Users, Wrench } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { EmptyState, ErrorState, formatDate, formatMoney, LoadingState, localDate, Metric, PageHeader, Panel, StatusBadge } from '../components/Shared'

export default function Dashboard() {
  const { data, loading, error, reload } = useResource('/dashboard')
  const { data: revenueHistory } = useResource('/transactions/summary?period=monthly')
  const { data: tasks } = useResource('/tasks')
  const { data: equipment } = useResource('/equipment')
  const { data: sessions } = useResource('/sessions')
  const recentTasks = (tasks || []).filter((task) => task.status !== 'done').slice(0, 4)
  const equipmentCount = equipment?.length || 0
  const monthlyTotals = new Map((revenueHistory || []).map((item) => [item.period, item]))
  const revenuePoints = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date()
    monthDate.setDate(1)
    monthDate.setMonth(monthDate.getMonth() - 5 + index)
    const period = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`
    const totals = monthlyTotals.get(period)
    return {
      month: monthDate.toLocaleDateString('en', { month: 'short' }),
      revenue: Number(totals?.revenue || 0),
      refunds: Number(totals?.refunds || 0),
      net: Number(totals?.revenue || 0) - Number(totals?.refunds || 0),
    }
  })
  const activityStart = new Date()
  activityStart.setHours(0, 0, 0, 0)
  activityStart.setDate(activityStart.getDate() - 29)
  const activityEnd = new Date()
  activityEnd.setHours(23, 59, 59, 999)
  const activeSessions = (sessions || []).filter((session) => {
    const start = new Date(session.scheduled_start)
    return ['active', 'completed'].includes(session.status) && start >= activityStart && start <= activityEnd
  })
  const sessionsByDate = new Map()
  activeSessions.forEach((session) => {
    const key = localDate(session.scheduled_start)
    const daily = sessionsByDate.get(key) || { visits: 0, clients: new Set() }
    daily.visits += 1
    if (session.member_id) daily.clients.add(session.member_id)
    sessionsByDate.set(key, daily)
  })
  const activityDays = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(activityStart)
    date.setDate(activityStart.getDate() + index)
    const key = localDate(date)
    const daily = sessionsByDate.get(key) || { visits: 0, clients: new Set() }
    return { date, key, visits: daily.visits, clients: daily.clients.size }
  })
  const maxDailyVisits = Math.max(1, ...activityDays.map((day) => day.visits))
  const leadingCells = (activityStart.getDay() + 6) % 7
  const activityHeatmap = Array.from({ length: 42 }, (_, index) => {
    const dayIndex = index - leadingCells
    if (dayIndex < 0 || dayIndex >= activityDays.length) return null
    const day = activityDays[dayIndex]
    return { ...day, level: day.visits ? Math.min(4, Math.ceil((day.visits / maxDailyVisits) * 4)) : 0 }
  })
  const activityVisitCount = activeSessions.length
  const activityClientCount = new Set(activeSessions.filter((session) => session.member_id).map((session) => session.member_id)).size
  const roomActivityData = [
    { name: 'Client activity', value: activityClientCount, color: '#f27b4a' },
    { name: 'Male sauna', value: activeSessions.filter((session) => session.room === 'Steam Room - Male').length, color: '#86efac' },
    { name: 'Female sauna', value: activeSessions.filter((session) => session.room === 'Steam Room - Female').length, color: '#60a5fa' },
    { name: 'Male massage', value: activeSessions.filter((session) => session.room === 'Massage Room - Male' || session.massage_room === 'Massage Room - Male').length, color: '#f9a8d4' },
    { name: 'Female massage', value: activeSessions.filter((session) => session.room === 'Massage Room - Female' || session.massage_room === 'Massage Room - Female').length, color: '#c4b5fd' },
  ].filter((segment) => segment.value > 0)
  const roomActivityTotal = roomActivityData.reduce((total, segment) => total + segment.value, 0)
  const revenueMin = Math.min(0, ...revenuePoints.map((point) => point.net))
  const revenueMax = Math.max(0, ...revenuePoints.map((point) => point.net))
  const revenueRange = revenueMax - revenueMin || 1
  const revenueBaseline = revenueMax || revenueMin ? ((revenueMax / revenueRange) * 100) : 50

  return ( 
    <div className="page-content">
      <PageHeader eyebrow="PAGES / OVERVIEW" title="Club dashboard" description={new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())} />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && <LoadingState label="Loading today's overview" />}
      {data && (
        <>
          <nav className="quick-access" aria-label="Quick access">
            <span className="quick-access-label">Quick access</span>
            <NavLink to="/" end className={({ isActive }) => `quick-tab${isActive ? ' is-active' : ''}`}><LayoutDashboard size={14} />Overview</NavLink>
            <NavLink to="/sessions" className="quick-tab"><CalendarDays size={14} />Book session</NavLink>
            <NavLink to="/members" className="quick-tab"><Users size={14} />Members</NavLink>
            <NavLink to="/check-in" className="quick-tab"><LogIn size={14} />Check-in</NavLink>
            <NavLink to="/transactions" className="quick-tab"><CircleDollarSign size={14} />Finances</NavLink>
            <NavLink to="/equipment" className="quick-tab"><Wrench size={14} />Facilities</NavLink>
          </nav>

          <div className="metric-grid dashboard-metrics">
            <Metric label="Total members" value={data.members.total} note={`${data.members.active} currently active`} icon={Users} />
            <Metric label="Revenue this month" value={formatMoney(data.revenue.this_month)} note={`${formatMoney(data.revenue.today)} today`} icon={CircleDollarSign} tone="orange" />
            <Metric label="Sessions today" value={data.sessions.today.total || 0} note={`${data.sessions.today.active || 0} in progress`} icon={CalendarDays} tone="blue" />
            <Metric label="Active members" value={data.members.active} note={`${data.members.new_this_month} new this month`} icon={Activity} tone="rose" />
            <Metric label="Open tasks" value={data.tasks.pending} note="Staff checklist" icon={CheckCircle2} />
            <Metric label="Needs service" value={data.equipment.issues.length} note={`${data.alerts.unread} unread alerts`} icon={Wrench} tone="orange" />
          </div>

          <div className="dashboard-analytics">
            <Panel title="Finance health" detail="Net revenue by month" className="visual-panel finance-panel">
              <div className="chart-summary"><strong>{formatMoney(data.revenue.this_month)}</strong><span><ArrowUpRight size={14} /> Month to date</span></div>
              <div className="lollipop-chart" role="img" aria-label="Net revenue for the past six months">
                <div className="lollipop-zero" style={{ top: `${revenueBaseline}%` }} />
                {revenuePoints.map((point) => {
                  const position = revenueMax || revenueMin ? ((revenueMax - point.net) / revenueRange) * 100 : 50
                  const stemTop = Math.min(revenueBaseline, position)
                  return <div className="lollipop-item" key={point.month} title={`${point.month}: ${formatMoney(point.net)} net · ${formatMoney(point.revenue)} payments · ${formatMoney(point.refunds)} refunds`}>
                    <div className="lollipop-plot">
                      <span className="lollipop-stem" style={{ top: `${stemTop}%`, height: `${Math.abs(position - revenueBaseline)}%` }} />
                      <span className="lollipop-dot" style={{ top: `${position}%` }} />
                    </div>
                    <span className="lollipop-month">{point.month}</span>
                  </div>
                })}
              </div>
              <div className="lollipop-legend"><span><i />Net after refunds</span><small>Hover a month for payments and refunds</small></div>
            </Panel>

            <Panel title="Client activity" detail="30-day room usage" className="visual-panel health-panel">
              <div className="donut-wrap">
                {roomActivityData.length ? <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roomActivityData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="67%" outerRadius="91%" paddingAngle={3} stroke="none">
                      {roomActivityData.map((segment) => <Cell key={segment.name} fill={segment.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#242424', border: '1px solid #383838', borderRadius: 5, color: '#f4f4f4' }} />
                  </PieChart>
                </ResponsiveContainer> : <div className="donut-loading">Loading activity</div>}
                <div className="donut-center"><strong>{roomActivityTotal ? `${Math.round((roomActivityData[0]?.value || 0) / roomActivityTotal * 100)}%` : '—'}</strong><span>{roomActivityTotal ? 'client activity' : 'no data'}</span></div>
              </div>
              <div className="donut-legend">
                {roomActivityData.map((segment) => (
                  <span key={segment.name}><i style={{ background: segment.color }} />{segment.name} <b>{segment.value}</b></span>
                ))}
              </div>
            </Panel>

            <Panel title="Client activity" detail="Daily visits · Last 30 days" className="visual-panel heatmap-panel">
              <div className="heatmap-summary"><strong>{activityVisitCount}</strong><span>visits</span><i /> <strong>{activityClientCount}</strong><span>members</span></div>
              <div className="activity-heatmap" aria-label="Client visits by day over the last 30 days">
                <div className="heatmap-weekdays" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
                <div className="heatmap-grid" role="grid">
                  {activityHeatmap.map((day, index) => day ? (
                    <span key={day.key} role="gridcell" className={`heatmap-cell heat-level-${day.level}`} title={`${day.date.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}: ${day.visits} visits, ${day.clients} members`} aria-label={`${day.date.toLocaleDateString('en', { month: 'long', day: 'numeric' })}: ${day.visits} visits, ${day.clients} members`} />
                  ) : <span key={`empty-${index}`} className="heatmap-cell heatmap-empty" aria-hidden="true" />)}
                </div>
              </div>
              <div className="heatmap-legend"><span>Fewer visits</span><div>{[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heatmap-cell heat-level-${level}`} />)}</div><span>More visits</span></div>
            </Panel>
          </div>

          <div className="dashboard-ops">
            <Panel title="Memberships to renew" detail="Expiring in the next 7 days" className="ops-panel">
              {data.alerts.expiring_memberships.length ? <div className="compact-list">
                {data.alerts.expiring_memberships.slice(0, 4).map((membership) => <div className="compact-row" key={membership.id}>
                  <span className="avatar">{membership.member_name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
                  <span className="compact-copy"><strong>{membership.member_name}</strong><small>{membership.plan_name}</small></span>
                  <small className="compact-date">{formatDate(membership.end_date, { month: 'short', day: 'numeric' })}</small>
                </div>)}
              </div> : <EmptyState title="All memberships current" detail="No renewals due this week." />}
            </Panel>

            <Panel title="Staff tasks" detail={`${data.tasks.pending} open items`} className="ops-panel">
              {recentTasks.length ? <div className="compact-list task-compact-list">
                {recentTasks.map((task) => <div className="compact-row task-compact-row" key={task.id}>
                  <span className={`task-dot task-dot-${task.priority}`} />
                  <span className="compact-copy"><strong>{task.title}</strong><small>{task.assigned_to || 'Unassigned'}</small></span>
                  <StatusBadge value={task.priority} />
                </div>)}
              </div> : <EmptyState title="Task list is clear" detail="New staff tasks will appear here." />}
            </Panel>

            <Panel title="Today's floor" detail="Session activity" className="ops-panel floor-panel">
              <div className="floor-stats">
                <div><span>Scheduled</span><strong>{data.sessions.today.scheduled || 0}</strong></div>
                <div><span>In session</span><strong>{data.sessions.today.active || 0}</strong></div>
                <div><span>Completed</span><strong>{data.sessions.today.completed || 0}</strong></div>
              </div>
              <div className="floor-note"><span className="live-dot" /> Front desk ready</div>
            </Panel>

            <Panel title="Facility status" detail="Room and equipment readiness" className="ops-panel readiness-panel">
              <div className="readiness-score"><div><strong>{Math.max(equipmentCount - data.equipment.issues.length, 0)}</strong><span> / {equipmentCount} ready</span></div><span className="readiness-icon"><Wrench size={17} /></span></div>
              <div className="readiness-track"><span style={{ width: `${equipmentCount ? Math.max(((equipmentCount - data.equipment.issues.length) / equipmentCount) * 100, 0) : 0}%` }} /></div>
              <div className="readiness-note"><Bell size={13} /> {data.equipment.issues.length ? `${data.equipment.issues.length} items need attention` : 'No equipment issues reported'}</div>
            </Panel>
          </div>

          <Panel title="Recent activity" detail="Latest transactions across the club" className="wide-panel activity-panel">
            {data.recent_transactions.length ? (
              <div className="table-scroll"><table>
                <thead><tr><th>Member</th><th>Activity</th><th>Date</th><th>Status</th><th className="numeric">Amount</th></tr></thead>
                <tbody>{data.recent_transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td><strong>{transaction.member_name || 'Walk-in'}</strong></td>
                    <td>{transaction.description || transaction.category}</td>
                    <td>{formatDate(transaction.logged_at)}</td>
                    <td><StatusBadge value={transaction.status} /></td>
                    <td className="numeric">{formatMoney(transaction.amount)}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <EmptyState title="No recent activity" detail="Transactions will appear here as the club gets moving." />}
          </Panel>
        </>
      )}
    </div>
  )
}