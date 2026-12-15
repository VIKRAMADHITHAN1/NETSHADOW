import { Activity, BarChart3, Flag, HeartPulse, LayoutDashboard, Monitor, Network, Settings, ShieldAlert } from 'lucide-react'
export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard }, { to: '/network', label: 'Network', icon: Network },
  { to: '/threats', label: 'Threats', icon: ShieldAlert }, { to: '/incidents', label: 'Incidents', icon: Flag },
  { to: '/self-healing', label: 'Self-healing', icon: HeartPulse }, { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/devices', label: 'Devices', icon: Monitor }, { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
]
