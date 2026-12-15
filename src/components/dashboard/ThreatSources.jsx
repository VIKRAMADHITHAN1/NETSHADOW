import { ChevronRight, Globe, ShieldAlert } from 'lucide-react'
import Badge from '../ui/Badge'
import Card from '../ui/Card'

export default function ThreatSources({ sources, demo }) {
  const total = sources.reduce((s, x) => s + x.count, 0)
  const max = Math.max(...sources.map((x) => x.count))

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe size={15} className="text-amber2" />
          <h2 className="text-[15px] font-semibold text-tx">Top threat sources</h2>
        </div>
        {demo && <Badge>Demo data</Badge>}
      </div>

      <div className="space-y-1">
        {sources.map((s) => (
          <div
            key={s.ip}
            className="group flex cursor-pointer items-center gap-3 rounded-xl border border-transparent p-2 transition-all duration-200 hover:border-line hover:bg-hover/80 hover:translate-x-1"
          >
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <b className="font-mono text-xs text-tx transition-colors group-hover:text-amber2">
                  {s.ip}
                </b>
                <span className="meta text-[11px]">
                  {s.country} · {s.count} events
                </span>
              </div>
              {/* Animated Progress Bar */}
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-line/80">
                <i
                  className="block h-full rounded-full bg-gradient-to-r from-amber to-amber2 transition-all duration-500 group-hover:shadow-[0_0_8px_#F2B24C]"
                  style={{ width: `${(s.count / max) * 100}%` }}
                />
              </div>
            </div>

            <span
              className="grid h-[24px] w-[24px] place-items-center rounded-full border border-amber/40 bg-panel text-amber2 transition-transform duration-200 group-hover:scale-110 group-hover:border-amber"
              aria-hidden
            >
              <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </span>

            <b className="w-10 text-right font-mono text-xs text-tx">
              {Math.round((s.count / total) * 100)}%
            </b>
          </div>
        ))}
      </div>
    </Card>
  )
}
