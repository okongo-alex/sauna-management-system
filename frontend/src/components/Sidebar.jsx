import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Activity, Bell, CalendarDays, CircleDollarSign, ClipboardCheck,
  LayoutDashboard, Leaf, Users, UserRoundPlus, Wrench,
} from 'lucide-react'
import { request } from '../lib/api'

const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/members', label: 'Members', icon: Users },
  { to: '/guests', label: 'Guests', icon: UserRoundPlus },
  { to: '/sessions', label: 'Sessions', icon: CalendarDays },
  { to: '/transactions', label: 'Transactions', icon: CircleDollarSign },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/equipment', label: 'Equipment', icon: Wrench },
  { to: '/tasks', label: 'Staff tasks', icon: ClipboardCheck },
]

export default function Sidebar() {
  const [unread, setUnread] = useState(0)
  const [company, setCompany] = useState({ name: 'Ember Sauna Club', tagline: 'Sauna & wellness', logo_data_url: '' })

  useEffect(() => {
    request('/alerts/unread-count')
      .then((result) => setUnread(result.count || 0))
      .catch(() => setUnread(0))
    request('/company-profile')
      .then((result) => setCompany(result))
      .catch(() => {})

    function handleCompanyUpdate(event) {
      setCompany(event.detail)
    }

    window.addEventListener('company-profile-updated', handleCompanyUpdate)
    return () => window.removeEventListener('company-profile-updated', handleCompanyUpdate)
  }, [])

  return (
    <aside className="sidebar">
      <NavLink className="brand" to="/profile" aria-label="Edit company profile">
        <span className={`brand-mark${company.logo_data_url ? ' has-logo' : ''}`}>{company.logo_data_url ? <img src={company.logo_data_url} alt="" /> : <Leaf size={19} />}</span>
        <span className="brand-copy"><strong>{company.name}</strong><small>{company.tagline || 'Company profile'}</small></span>
      </NavLink>

      <div className="sidebar-section-label">Workspace</div>
      <nav className="primary-nav" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
            {label === 'Alerts' && unread > 0 && <span className="nav-count">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="live-indicator"><span />Service status</div>
        <div className="sidebar-footer-title"><Activity size={15} /> Local operations</div>
        <small>Member care, without the guesswork.</small>
      </div>
    </aside>
  )
}