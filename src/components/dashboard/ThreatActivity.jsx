import { motion } from 'framer-motion'
import { Activity, Radio, Search, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import useDebounce from '../../hooks/useDebounce'
import SeverityBadge from '../threats/SeverityBadge'
import Badge from '../ui/Badge'
import Card from '../ui/Card'

export default function ThreatActivity({ events = [], demo }) {
  const [q, setQ] = useState('')
  const [sev, setSev] = useState('')
  const [hoveredId, setHoveredId] = useState(null)
  const dq = useDebounce(q).toLowerCase()

  const rows = useMemo(
    () =>
      events
        .filter(
          (e) =>
            (!sev || e.severity === sev) &&
            (!dq || Object.values(e).join(' ').toLowerCase().includes(dq))
        )
        .slice(0, 12),
    [events, dq, sev]
  )

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-amber2" />
          <h2 className="text-[15px] font-semibold text-tx">Live security activity</h2>
          {!demo && (
            <span className="flex items-center gap-1 rounded bg-ok/10 px-1.5 py-0.5 text-[10px] font-mono text-ok">
              <Radio size={10} className="animate-pulse" />
              LIVE INGESTION
            </span>
          )}
        </div>
        {demo && <Badge>Demo data</Badge>}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <label className="flex h-9 flex-1 min-w-[200px] items-center gap-2 rounded-lg border border-line bg-bg2 px-2.5 transition-all focus-within:border-amber focus-within:shadow-[0_0_12px_rgba(216,154,61,0.15)]">
          <Search size={15} className="text-mut" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            placeholder="Search events, IP, signature, vector..."
            aria-label="Search events"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-mut text-xs"
          />
        </label>
        <select
          value={sev}
          onChange={(e) => setSev(e.target.value)}
          aria-label="Filter by severity"
          className="rounded-lg border border-line bg-panel px-3 text-xs text-tx outline-none transition hover:border-line/90 focus:border-amber"
        >
          <option value="">Filter: all severities</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-[10px] border border-line/80 bg-bg2/90 shadow-inner">
        <table className="w-full min-w-[620px] border-collapse text-left">
          <thead>
            <tr>
              {['Time', 'Event / Signature', 'Source IP', 'Type', 'Severity', 'Status'].map((h) => (
                <th
                  key={h}
                  className="border-b border-line px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-mut"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const isHovered = hoveredId === e.id
              return (
                <motion.tr
                  key={e.id}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  onMouseEnter={() => setHoveredId(e.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`group relative cursor-pointer border-b border-[#1c1d1a] transition-all duration-150 last:border-0 ${
                    isHovered ? 'bg-[#1a1b18] shadow-[inset_3px_0_0_#D89A3D]' : 'hover:bg-[#161715]'
                  }`}
                >
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11.5px] text-mut group-hover:text-tx2">
                    {e.time}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-medium text-tx transition-colors group-hover:text-amber2 max-w-[240px] truncate" title={e.event}>
                    {e.event}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-tx2">
                    {e.source}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-tx2">
                    {e.type}
                  </td>
                  <td className="px-3 py-2.5">
                    <SeverityBadge level={e.severity} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs font-mono text-tx2">
                    <span className="flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${e.status === 'Blocked' ? 'bg-bad' : e.status === 'Contained' ? 'bg-warn' : 'bg-ok'}`} />
                      {e.status}
                    </span>
                  </td>
                </motion.tr>
              )
            })}
            {!rows.length && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-tx2">
                  {!events.length && !demo ? (
                    <div className="space-y-1">
                      <b className="block text-tx font-mono text-sm tracking-wider">NO LIVE EVENTS</b>
                      <span className="meta text-xs">Waiting for telemetry from NetShadow Sensor, Suricata EVE, or Zeek.</span>
                    </div>
                  ) : (
                    <span>No events match the active filter criteria.</span>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
