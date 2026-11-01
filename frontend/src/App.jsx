import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Members from './pages/Members'
import MemberProfile from './pages/MemberProfile'
import CheckIn from './pages/CheckIn'
import Sessions from './pages/Sessions'
import Transactions from './pages/Transactions'
import Alerts from './pages/Alerts'
import Equipment from './pages/Equipment'
import Tasks from './pages/Tasks'
import CompanyProfile from './pages/CompanyProfile'

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/members" element={<Members />} />
            <Route path="/members/:id" element={<MemberProfile />} />
            <Route path="/check-in" element={<CheckIn />} />
            <Route path="/guests" element={<Navigate to="/check-in" replace />} />
            <Route path="/sessions" element={<Sessions />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/equipment" element={<Equipment />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/profile" element={<CompanyProfile />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
