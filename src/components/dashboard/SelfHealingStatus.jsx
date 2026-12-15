import HealingActions from '../healing/HealingActions'
import HealingTimeline from '../healing/HealingTimeline'
import Badge from '../ui/Badge'
import Tilt from '../ui/Tilt'

export default function SelfHealingStatus({ healing: h, demo }) {
  const s = h.stats
  const stats = [
    { label: 'Actions today', val: s.actions, color: 'text-tx' },
    { label: 'Successful', val: s.ok, color: 'text-ok' },
    { label: 'Failed', val: s.failed, color: 'text-bad' },
    { label: 'Rolled back', val: s.rolledBack, color: 'text-tx2' },
    { label: 'Avg response', val: `${s.avgSec} s`, color: 'text-amber2' },
  ]

  return (
    <Tilt max={5} depth={20} className="!border-[#4a3a1f] shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <span className="h-2.5 w-2.5 rounded-full bg-ok animate-ping absolute inset-0" />
            <span className="h-2.5 w-2.5 rounded-full bg-ok block relative" />
          </div>
          <h2 className="text-[15px] font-semibold text-tx">Self-healing mesh engine</h2>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-0.5 text-xs text-tx2">
            Autonomous Pipeline
          </span>
        </div>
        <div className="flex items-center gap-2">
          {demo && <Badge>Demo data</Badge>}
          <HealingActions demo={demo} />
        </div>
      </div>

      <HealingTimeline steps={h.steps} />

      <div className="grid grid-cols-2 gap-2.5 border-t border-line/80 pt-3.5 sm:grid-cols-5">
        {stats.map((item) => (
          <div
            key={item.label}
            className="group rounded-xl border border-line/50 bg-bg2/60 p-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber/40 hover:bg-bg2"
          >
            <span className="text-[11px] text-tx2 transition-colors group-hover:text-tx">
              {item.label}
            </span>
            <b className={`mt-0.5 block text-xl font-bold ${item.color}`}>
              {item.val}
            </b>
          </div>
        ))}
      </div>
    </Tilt>
  )
}
