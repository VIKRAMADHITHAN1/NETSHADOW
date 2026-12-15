import { Activity, AlertTriangle, Monitor, ShieldCheck, TrendingUp } from 'lucide-react'
import Tilt from '../ui/Tilt'

export default function SummaryCards({ summary: s, health: h }) {
  const items = [
    {
      label: 'Threats detected',
      val: s.threats,
      note: `▲ ${s.threatsDelta}% from previous period`,
      icon: AlertTriangle,
      color: 'text-amber2',
      glow: 'rgba(242,178,76,0.15)',
    },
    {
      label: 'Active incidents',
      val: s.incidents,
      note: s.incidentNote,
      icon: Activity,
      color: 'text-bad',
      glow: 'rgba(201,100,95,0.15)',
    },
    {
      label: 'Devices monitored',
      val: s.devices,
      note: `${h.healthy} healthy · ${h.warning} warn · ${h.isolated} isolated`,
      icon: Monitor,
      color: 'text-ok',
      glow: 'rgba(111,175,130,0.15)',
    },
    {
      label: 'Network risk score',
      val: s.risk,
      note: 'Score steady over 24h period',
      icon: ShieldCheck,
      color: 'text-info',
      glow: 'rgba(124,145,173,0.15)',
    },
  ]

  return (
    <div className="col-span-12 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Tilt
            key={item.label}
            max={8}
            depth={22}
            className="group cursor-pointer select-none"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-medium text-tx2 transition-colors group-hover:text-tx">
                {item.label}
              </span>
              <div
                className={`grid h-8 w-8 place-items-center rounded-xl border border-line bg-bg2 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 ${item.color}`}
                style={{
                  boxShadow: `0 0 12px ${item.glow}`,
                }}
              >
                <Icon size={16} />
              </div>
            </div>

            <div className="my-1.5 text-[32px] font-bold leading-tight tracking-tight text-tx transition-transform duration-200 group-hover:translate-x-0.5">
              {item.val}
            </div>

            <div className="meta flex items-center gap-1.5 transition-colors group-hover:text-tx2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber" />
              <span>{item.note}</span>
            </div>
          </Tilt>
        )
      })}
    </div>
  )
}
