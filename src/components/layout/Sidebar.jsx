import { LogOut, ShieldCheck, User } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { NAV } from '../../lib/nav'
import { useAuth } from '../../context/AuthContext'

function getInitials(name) {
  if (!name) return 'SA'
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function Sidebar({ open, onClose }) {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  // Build nav — add Admin link only for admins
  const allNav = isAdmin
    ? [...NAV, { to: '/admin', label: 'Admin', icon: ShieldCheck }]
    : NAV

  const main = allNav.slice(0, -1)
  const settings = allNav[allNav.length - 1]

  const link = (n) => (
    <NavLink
      key={n.to}
      to={n.to}
      end={n.to === '/'}
      onClick={onClose}
      className={({ isActive }) =>
        `nav-item group relative overflow-hidden transition-all duration-200 hover:translate-x-1 hover:border-[#3a3b37] ${
          isActive
            ? 'on border-l-2 border-l-amber bg-panel/90 text-tx shadow-[0_0_15px_rgba(216,154,61,0.12)]'
            : 'hover:bg-hover/80 hover:text-tx'
        }`
      }
    >
      <n.icon
        size={16}
        strokeWidth={1.8}
        className="transition-transform duration-200 group-hover:scale-115 group-hover:text-amber2"
        aria-hidden
      />
      <span className="font-medium tracking-wide">{n.label}</span>
      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-amber opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
    </NavLink>
  )

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        aria-label="Primary"
        className={`fixed inset-y-2.5 left-2.5 z-30 flex w-60 shrink-0 flex-col rounded-2xl border border-line bg-gradient-to-b from-[#141514] via-[#101110] to-bg2 p-3.5 shadow-2xl transition-transform duration-300 lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)] lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-[115%]'
        }`}
      >
        <div className="group flex items-center gap-2.5 px-1.5 pb-5 cursor-pointer">
          <div className="relative transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
            <svg width="32" height="32" viewBox="0 0 30 30" fill="none" aria-hidden>
              <rect x=".5" y=".5" width="29" height="29" rx="8" fill="#141514" stroke="#292A27" />
              <path
                d="M9 21V9l12 12V9"
                stroke="#D89A3D"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="absolute -inset-1 -z-10 rounded-lg bg-amber/20 opacity-0 blur-sm transition-opacity group-hover:opacity-100" />
          </div>
          <div>
            <b className="block text-sm tracking-widest text-tx">NETSHADOW</b>
            <small className="text-[10.5px] text-mut">Self-healing security mesh</small>
          </div>
        </div>

        <nav className="flex flex-col gap-1">{main.map(link)}</nav>
        <div className="flex-1" />
        <nav>{link(settings)}</nav>

        {/* User profile pill */}
        <div className="mt-2.5 flex items-center gap-2.5 border-t border-line/80 px-1.5 pt-3">
          <NavLink
            to="/user-dashboard"
            onClick={onClose}
            className="grid h-[32px] w-[32px] place-items-center rounded-full border border-[#3a3b37] bg-panel text-[11px] font-bold text-amber2 shadow-inner hover:border-amber/50 transition-colors shrink-0"
            title="My Profile"
          >
            {getInitials(user?.full_name)}
          </NavLink>
          <div className="flex-1 min-w-0">
            <b className="block text-xs text-tx truncate">{user?.full_name || 'SOC Analyst'}</b>
            <small className="text-[10px] text-mut truncate block">
              {user?.role === 'admin' ? 'Administrator' : user?.clearance || 'Analyst'}
            </small>
          </div>
          <button
            className="btn h-8 w-8 justify-center p-0 hover:border-bad/40 hover:text-bad"
            aria-label="Log out"
            onClick={handleLogout}
            title="Sign out"
          >
            <LogOut size={14} aria-hidden />
          </button>
        </div>
      </aside>
    </>
  )
}
