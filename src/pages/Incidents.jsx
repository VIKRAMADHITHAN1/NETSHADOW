import React, { useEffect, useState, useCallback } from 'react'
import { Flag, RefreshCw, AlertTriangle, Clock, CheckCircle2, XCircle, Filter } from 'lucide-react'
import { getIncidents } from '../api/incidents'
import Card from '../components/ui/Card'

const STATUS_STYLE = {
  open: 'text-red-400 border-red-500/40 bg-red-500/10',
  investigating: 'text-amber border-amber/40 bg-amber/10',
  contained: 'text-blue-400 border-blue-500/40 bg-blue-500/10',
  resolved: 'text-green-400 border-green-500/40 bg-green-500/10',
  closed: 'text-mut border-line',
}

const SEV_DOT = {
  CRITICAL: 'bg-red-400 animate-pulse',
  HIGH: 'bg-orange-400',
  MEDIUM: 'bg-amber',
  LOW: 'bg-green-400',
}

function IncidentCard({ inc }) {
  const status = (inc.status || 'open').toLowerCase()
  const sev = (inc.severity || 'MEDIUM').toUpperCase()

  return (
    <div className="border-b border-line/60 last:border-0 px-4 py-3.5 hover:bg-panel/50 transition-colors">
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEV_DOT[sev] ?? 'bg-mut'}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <p className="text-[13px] font-semibold text-tx">{inc.title || inc.event || 'Incident'}</p>
            <span className={`rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${STATUS_STYLE[status] ?? 'text-mut border-line'}`}>
              {status}
            </span>
            <span className="rounded border border-line/50 bg-bg2/60 px-1.5 py-0.5 text-[9.5px] text-mut uppercase font-bold">
              {sev}
            </span>
          </div>
          <p className="text-[11.5px] text-mut mb-2 line-clamp-2">{inc.description || inc.event || 'Security incident detected by sensor mesh.'}</p>
          <div className="flex flex-wrap gap-3 text-[10.5px] text-mut">
            <span className="flex items-center gap-1"><Clock size={10} /> {inc.time || inc.timestamp || '—'}</span>
            {inc.source && <span>Source: <span className="font-mono text-tx2">{inc.source}</span></span>}
            {inc.affected_devices > 0 && <span>Devices: <span className="text-amber">{inc.affected_devices}</span></span>}
            {inc.sensor_id && <span>Sensor: <span className="text-tx2">{inc.sensor_id}</span></span>}
          </div>
        </div>
        <div className="shrink-0">
          {status === 'resolved' || status === 'closed'
            ? <CheckCircle2 size={16} className="text-green-400" />
            : status === 'open'
            ? <XCircle size={16} className="text-red-400" />
            : <AlertTriangle size={16} className="text-amber" />}
        </div>
      </div>
    </div>
  )
}

export default function Incidents() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('ALL')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getIncidents()
      setData(res.incidents || [])
    } catch {
      setError('Cannot reach backend. Make sure the backend is running.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  const filtered = filter === 'ALL'
    ? data
    : data.filter((i) => (i.status || 'open').toLowerCase() === filter.toLowerCase())

  const counts = {
    open: data.filter((i) => (i.status || 'open').toLowerCase() === 'open').length,
    investigating: data.filter((i) => (i.status || '').toLowerCase() === 'investigating').length,
    resolved: data.filter((i) => ['resolved', 'closed'].includes((i.status || '').toLowerCase())).length,
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <Flag size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Incident Management</h1>
            {counts.open > 0 && (
              <span className="rounded-full border border-red-500/50 bg-red-500/10 px-2 py-0.5 text-[9.5px] font-bold text-red-400 uppercase animate-pulse">
                {counts.open} OPEN
              </span>
            )}
          </div>
          <p className="text-mut text-[12px]">Active and historical security incidents tracked by NetShadow. Auto-refreshes every 15 seconds.</p>
        </div>
        <button onClick={load} disabled={loading} className="btn text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Open', count: counts.open, color: 'text-red-400', icon: XCircle },
          { label: 'Investigating', count: counts.investigating, color: 'text-amber', icon: AlertTriangle },
          { label: 'Resolved', count: counts.resolved, color: 'text-green-400', icon: CheckCircle2 },
        ].map(({ label, count, color, icon: Icon }) => (
          <Card key={label} className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Icon size={13} className={color} />
              <span className="text-[11px] text-mut">{label}</span>
            </div>
            <p className={`text-2xl font-bold ${color}`}>{count}</p>
          </Card>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1 w-fit">
        {['ALL', 'OPEN', 'INVESTIGATING', 'RESOLVED'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded px-2.5 py-1 text-[11px] font-medium transition-all ${
              filter === s ? 'bg-amber text-[#1a1207] font-bold' : 'text-mut hover:text-tx'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <Card hoverGlow={false} className="p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <Flag size={13} className="text-amber" />
          <span className="text-[12px] font-semibold">Incidents — {filtered.length} records</span>
        </div>

        {error && (
          <div className="px-4 py-6 text-center text-[12px] text-bad">
            <AlertTriangle size={24} className="mx-auto mb-2 opacity-60" />
            {error}
          </div>
        )}

        {loading && !data.length && (
          <div className="px-4 py-8 text-center text-[12px] text-mut animate-pulse">Loading incidents…</div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="px-4 py-10 text-center text-[12px] text-mut">
            <Flag size={28} className="mx-auto mb-2 opacity-30" />
            <p>{data.length === 0
              ? 'No incidents recorded yet. Incidents are created when threats exceed severity thresholds.'
              : 'No incidents match the selected filter.'
            }</p>
          </div>
        )}

        <div>{filtered.map((inc, i) => <IncidentCard key={inc.id || i} inc={inc} />)}</div>
      </Card>
    </div>
  )
}
