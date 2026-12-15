import { Activity, Cpu, Network, ShieldCheck, TrendingDown, TrendingUp, Wifi } from 'lucide-react'
import { useEffect, useState } from 'react'
import Badge from '../ui/Badge'
import Card from '../ui/Card'

export default function DetectionIntelligence({ info: i, demo, realtimeNetwork }) {
  const [rtData, setRtData] = useState(realtimeNetwork || null)
  const [pulseKey, setPulseKey] = useState(0)

  // Animate metrics when realtime data updates
  useEffect(() => {
    if (realtimeNetwork) {
      setRtData(realtimeNetwork)
      setPulseKey((k) => k + 1)
    }
  }, [realtimeNetwork])

  const kv = [
    { label: 'Confidence', value: `${i.confidence}%`, color: 'text-ok' },
    { label: 'Anomaly score', value: i.score, color: 'text-warn' },
    { label: 'Model', value: i.model, color: 'text-tx' },
    { label: 'Version', value: i.version, color: 'text-info' },
  ]

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu size={15} className="text-amber2" />
          <h2 className="text-[15px] font-semibold">Detection intelligence</h2>
        </div>
        {demo && <Badge>Demo data</Badge>}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <b className="text-sm text-tx">Isolation Forest & GNN</b>
        <span className="flex items-center gap-1.5 rounded-full border border-line bg-ok/10 px-2.5 py-0.5 text-xs text-ok">
          <i className="h-1.5 w-1.5 rounded-full bg-ok animate-pulse" />
          {i.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {kv.map(({ label, value, color }) => (
          <div
            key={label}
            className="group rounded-xl border border-line bg-bg2/90 p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber/40"
          >
            <span className="meta block text-[11px]">{label}</span>
            <b className={`mt-0.5 block text-[15px] font-bold ${color}`}>{value}</b>
          </div>
        ))}
      </div>

      {/* Real Network Telemetry Panel */}
      {rtData && !demo && (
        <div className="mt-3 rounded-xl border border-ok/30 bg-ok/5 p-3 space-y-2" key={pulseKey}>
          <div className="flex items-center gap-2 border-b border-ok/20 pb-1.5">
            <Wifi size={13} className="text-ok" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ok">
              Live Host Telemetry
            </span>
            <span className="ml-auto rounded bg-ok/20 px-1.5 text-[9px] font-mono text-ok">
              REAL
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="space-y-0.5">
              <span className="meta block text-[10px]">Bandwidth ↓ In</span>
              <span className="flex items-center gap-1 font-mono font-semibold text-ok">
                <TrendingDown size={11} />
                {rtData.bandwidth_in_mbps?.toFixed(2)} Mbps
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="meta block text-[10px]">Bandwidth ↑ Out</span>
              <span className={`flex items-center gap-1 font-mono font-semibold ${rtData.bandwidth_out_mbps > 20 ? 'text-bad' : 'text-tx'}`}>
                <TrendingUp size={11} />
                {rtData.bandwidth_out_mbps?.toFixed(2)} Mbps
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="meta block text-[10px]">Packet Rate</span>
              <span className={`font-mono font-semibold ${rtData.packet_rate > 5000 ? 'text-warn' : 'text-tx2'}`}>
                {rtData.packet_rate?.toLocaleString()} pps
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="meta block text-[10px]">Open Sockets</span>
              <span className={`font-mono font-semibold ${rtData.active_connections > 60 ? 'text-bad' : 'text-tx2'}`}>
                {rtData.active_connections}
              </span>
            </div>
          </div>
        </div>
      )}

      {demo && (
        <p className="meta mt-3 text-[11px]">
          Real host bandwidth & socket telemetry activates when the backend is connected.
        </p>
      )}
    </Card>
  )
}
