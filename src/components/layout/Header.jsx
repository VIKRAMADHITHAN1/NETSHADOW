import { Bell, Menu, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import MiniCyberCore from '../3d/MiniCyberCore'
import { useAuth } from '../../context/AuthContext'

function getInitials(name) {
  if (!name) return 'SA'
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function Header({ demo, onMenu, connectionStatus = 'LIVE' }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  const getStatusBadge = () => {
    switch (connectionStatus) {
      case 'LIVE':
        return (
          <span className="flex cursor-default items-center gap-1.5 rounded-full border border-ok/50 bg-ok/10 px-2.5 py-0.5 text-xs font-mono text-ok shadow-[0_0_8px_rgba(111,175,130,0.25)]">
            <span className="h-1.5 w-1.5 rounded-full bg-ok animate-pulse" />
            LIVE
          </span>
        )
      case 'CONNECTING':
        return (
          <span className="flex cursor-default items-center gap-1.5 rounded-full border border-amber/50 bg-amber/10 px-2.5 py-0.5 text-xs font-mono text-amber">
            <span className="h-1.5 w-1.5 rounded-full bg-amber animate-ping" />
            CONNECTING
          </span>
        )
      case 'RECONNECTING':
        return (
          <span className="flex cursor-default items-center gap-1.5 rounded-full border border-warn/50 bg-warn/10 px-2.5 py-0.5 text-xs font-mono text-warn">
            <span className="h-1.5 w-1.5 rounded-full bg-warn animate-pulse" />
            RECONNECTING
          </span>
        )
      case 'OFFLINE':
      default:
        return (
          <span className="flex cursor-default items-center gap-1.5 rounded-full border border-bad/50 bg-bad/10 px-2.5 py-0.5 text-xs font-mono text-bad">
            <span className="h-1.5 w-1.5 rounded-full bg-bad" />
            OFFLINE
          </span>
        )
    }
  }

  return (
    <header className="sticky top-3 z-20 mb-4 flex h-[60px] items-center gap-3 rounded-2xl border border-line bg-bg2/90 px-3.5 shadow-lg backdrop-blur-md transition duration-200 hover:border-[#3a3b37]">
      <button
        className="btn h-[34px] w-[34px] justify-center p-0 transition-transform active:scale-95 lg:hidden"
        onClick={onMenu}
        aria-label="Open navigation"
      >
        <Menu size={16} aria-hidden />
      </button>

      <label className="flex h-9 max-w-md flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 transition-all duration-200 focus-within:border-amber focus-within:shadow-[0_0_12px_rgba(216,154,61,0.2)]">
        <Search size={15} className="text-mut transition-colors group-focus-within:text-amber" aria-hidden />
        <input
          type="search"
          placeholder="Search security telemetry, nodes, CVEs..."
          aria-label="Search security events"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-mut"
        />
        <kbd className="hidden rounded border border-line bg-bg px-1.5 py-0.5 text-[10px] text-mut sm:inline">
          /
        </kbd>
      </label>

      <div className="flex-1" />

      {/* 3D Security Emblem Widget */}
      <div className="hidden items-center gap-2 rounded-xl border border-line/70 bg-panel/70 px-2.5 py-1 text-xs sm:flex">
        <MiniCyberCore size={26} color={0xd89a3d} />
        <span className="font-mono text-[11px] text-tx2">Mesh Sentinel Active</span>
      </div>

      {getStatusBadge()}

      {demo ? (
        <span
          className="tag flex cursor-default items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs transition duration-200 hover:border-amber hover:shadow-[0_0_8px_rgba(216,154,61,0.3)]"
          title="Demo simulation mode active"
        >
          <i className="h-1.5 w-1.5 rounded-full bg-amber animate-pulse" />
          DEMO SIMULATION
        </span>
      ) : (
        <span className="flex cursor-default items-center gap-1.5 rounded-full border border-ok/40 bg-ok/5 px-2.5 py-0.5 text-xs text-ok">
          <i className="h-1.5 w-1.5 rounded-full bg-ok" />
          LIVE NETWORK
        </span>
      )}

      <button
        className="btn group relative h-[34px] w-[34px] justify-center p-0 transition-transform active:scale-95"
        aria-label="Notifications"
      >
        <Bell size={16} className="text-tx2 transition-colors group-hover:text-amber2" aria-hidden />
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-amber2 shadow-[0_0_6px_rgba(242,178,76,0.8)]" />
      </button>

      {/* User avatar — links to profile */}
      <div
        className="hidden cursor-pointer items-center gap-2.5 rounded-xl p-1 transition hover:bg-hover md:flex"
        onClick={() => navigate('/user-dashboard')}
        title="My Profile"
      >
        <div className="grid h-[30px] w-[30px] place-items-center rounded-full border border-[#3a3b37] bg-panel text-[11px] font-semibold text-amber2 shadow-inner">
          {getInitials(user?.full_name)}
        </div>
        <div className="leading-tight">
          <b className="block text-tx">{user?.full_name || 'SOC Analyst'}</b>
          <small className="text-[11px] text-mut">{user?.clearance || 'SIH Clearance L3'}</small>
        </div>
      </div>
    </header>
  )
}
