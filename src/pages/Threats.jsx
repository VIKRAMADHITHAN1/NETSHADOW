import React, { useEffect, useState, useCallback } from 'react'
import { ShieldAlert, RefreshCw, Eye, Ban, ChevronDown, ChevronUp, AlertTriangle, Shield, Activity, Filter } from 'lucide-react'
import { getThreats } from '../api/threats'
import { blockIp } from '../api/selfHealing'
import Card from '../components/ui/Card'

const SEV_COLOR = {
  CRITICAL: 'text-red-400 border-red-500/40 bg-red-500/10',
  HIGH: 'text-orange-400 border-orange-500/40 bg-orange-500/10',
  MEDIUM: 'text-amber border-amber/40 bg-amber/10',
  LOW: 'text-green-400 border-green-500/40 bg-green-500/10',
  INFO: 'text-blue-400 border-blue-500/40 bg-blue-500/10',
}
const SEV_DOT = {
  CRITICAL: 'bg-red-400',
  HIGH: 'bg-orange-400',
  MEDIUM: 'bg-amber',
  LOW: 'bg-green-400',
  INFO: 'bg-blue-400',
}

function ThreatRow({ threat, onBlock }) {
  const [expanded, setExpanded] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const sev = (threat.severity || 'INFO').toUpperCase()

  const handleBlock = async (e) => {
    e.stopPropagation()
    if (!threat.source && !threat.src_ip) return
    if (!window.confirm(`Block IP ${threat.source || threat.src_ip}? This will apply a firewall rule.`)) return
    setBlocking(true)
    try {
      await blockIp(threat.source || threat.src_ip)
      if (onBlock) onBlock(threat)
    } catch {
      alert('Block request failed — check backend connectivity.')
    } finally {
      setBlocking(false)
    }
  }

  return (
    <div className="border-b border-line/60 last:border-b-0">
      <div
        className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-panel/60 transition-colors duration-150"
        onClick={() => setExpanded((p) => !p)}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${SEV_DOT[sev] ?? 'bg-mut'} ${sev === 'CRITICAL' ? 'animate-pulse' : ''}`} />

        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-tx truncate">{threat.event || threat.signature || 'Network Event'}</p>
          <p className="text-[11px] text-mut truncate">
            {threat.source || threat.src_ip || '—'} → {threat.dst_ip || threat.target || '—'} &nbsp;·&nbsp; {threat.protocol || 'TCP'} &nbsp;·&nbsp; {threat.time || threat.timestamp || '—'}
          </p>
        </div>

        <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEV_COLOR[sev] ?? 'text-mut border-line'}`}>
          {sev}
        </span>

        <span className="shrink-0 rounded border border-line/60 bg-bg2/80 px-1.5 py-0.5 text-[10px] text-mut uppercase">
          {threat.status || 'Detected'}
        </span>

        <button
          onClick={handleBlock}
          disabled={blocking}
          className="shrink-0 btn text-[10px] py-0.5 px-2 border-bad/40 text-bad hover:bg-bad/20 hover:border-bad disabled:opacity-40"
          title="Block source IP"
        >
          <Ban size={11} />
          {blocking ? '…' : 'Block'}
        </button>

        <span className="text-mut">{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      </div>

      {expanded && (
        <div className="bg-bg2/60 px-6 pb-4 pt-2 grid grid-cols-2 md:grid-cols-4 gap-3 text-[11.5px]">
          {[
            ['Threat ID', threat.id],
            ['Source IP', threat.source || threat.src_ip],
            ['Destination IP', threat.dst_ip || threat.target],
            ['Protocol', threat.protocol || 'TCP'],
            ['Port', threat.dst_port ? `:${threat.dst_port}` : '—'],
            ['Sensor', threat.sensor_id || 'sensor-01'],
            ['Anomaly Score', threat.anomaly_score != null ? `${(threat.anomaly_score * 100).toFixed(0)}%` : '—'],
            ['Source Feed', threat.telemetry_source || threat.source_feed || 'sensor'],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="text-mut mb-0.5">{k}</p>
              <p className="text-tx font-mono">{v || '—'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Threats() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState('time')
  const [blocked, setBlocked] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getThreats()
      setData(res.threats || [])
    } catch {
      setError('Could not reach backend. Make sure the backend is running on port 8000.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 10s
  useEffect(() => {
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [load])

  const filtered = data
    .filter((t) => filter === 'ALL' || (t.severity || '').toUpperCase() === filter)
    .filter((t) => {
      if (!search) return true
      const q = search.toLowerCase()
      return (
        (t.event || '').toLowerCase().includes(q) ||
        (t.source || '').toLowerCase().includes(q) ||
        (t.src_ip || '').toLowerCase().includes(q) ||
        (t.severity || '').toLowerCase().includes(q)
      )
    })

  const counts = data.reduce((acc, t) => {
    const s = (t.severity || 'INFO').toUpperCase()
    acc[s] = (acc[s] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <ShieldAlert size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Threat Intelligence</h1>
            <span className="rounded border border-amber/40 bg-amber/10 px-1.5 py-0.5 text-[9.5px] font-bold text-amber uppercase">
              Live Feed
            </span>
          </div>
          <p className="text-mut text-[12px]">Real-time threats detected by the NetShadow sensor mesh. Auto-refreshes every 10 seconds.</p>
        </div>
        <button onClick={load} disabled={loading} className="btn text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Critical', key: 'CRITICAL', icon: AlertTriangle, color: 'text-red-400' },
          { label: 'High', key: 'HIGH', icon: ShieldAlert, color: 'text-orange-400' },
          { label: 'Medium', key: 'MEDIUM', icon: Activity, color: 'text-amber' },
          { label: 'Low / Info', key: 'LOW', icon: Shield, color: 'text-green-400' },
        ].map(({ label, key, icon: Icon, color }) => (
          <Card key={key} className="p-3 cursor-pointer" onClick={() => setFilter(filter === key ? 'ALL' : key)}>
            <div className="flex items-center gap-2">
              <Icon size={15} className={color} />
              <span className="text-[11px] text-mut">{label}</span>
            </div>
            <p className={`text-2xl font-bold mt-1 ${color}`}>{counts[key] || 0}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1">
          {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-all ${
                filter === s
                  ? 'bg-amber text-[#1a1207] font-bold'
                  : 'text-mut hover:text-tx'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1.5 flex-1 min-w-[180px]">
          <Filter size={12} className="text-mut shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search threats, IPs…"
            className="bg-transparent text-[12px] text-tx placeholder:text-mut outline-none flex-1"
          />
        </div>
        <span className="text-[11px] text-mut ml-auto">{filtered.length} of {data.length} events</span>
      </div>

      {/* Threat Table */}
      <Card hoverGlow={false} className="p-0 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <Eye size={13} className="text-amber" />
          <span className="text-[12px] font-semibold text-tx">Detected Threats</span>
          <span className="ml-auto text-[10px] text-mut font-mono">
            {new Date().toLocaleTimeString()}
          </span>
        </div>

        {error && (
          <div className="px-4 py-6 text-center text-[12px] text-bad">
            <AlertTriangle size={24} className="mx-auto mb-2 opacity-60" />
            {error}
          </div>
        )}

        {loading && !data.length && (
          <div className="px-4 py-8 text-center text-[12px] text-mut animate-pulse">
            Loading threat data…
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="px-4 py-10 text-center text-[12px] text-mut">
            <Shield size={28} className="mx-auto mb-2 opacity-30" />
            <p>No threats match the current filter.</p>
            {data.length === 0 && (
              <p className="mt-1 text-[11px]">
                Start the sensor agent to ingest real network events: <code className="text-amber">python sensor/sensor.py</code>
              </p>
            )}
          </div>
        )}

        <div>
          {filtered.map((t, i) => (
            <ThreatRow key={t.id || i} threat={t} onBlock={(t) => setBlocked((p) => [t, ...p])} />
          ))}
        </div>
      </Card>

      {blocked.length > 0 && (
        <div className="rounded-xl border border-ok/30 bg-ok/5 px-4 py-3 text-[12px] text-ok">
          ✓ {blocked.length} source IP(s) blocked via firewall. Events still visible for audit.
        </div>
      )}
    </div>
  )
}
