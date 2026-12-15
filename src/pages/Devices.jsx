import React, { useEffect, useState, useCallback } from 'react'
import { Monitor, RefreshCw, Shield, AlertTriangle, CheckCircle2, XCircle, Wifi, Ban, Filter } from 'lucide-react'
import { getDevices } from '../api/devices'
import { isolate } from '../api/selfHealing'
import Card from '../components/ui/Card'

const STATUS_ICON = {
  healthy: CheckCircle2,
  active: CheckCircle2,
  isolated: XCircle,
  threat_investigating: AlertTriangle,
  offline: XCircle,
  blocked: Ban,
}
const STATUS_COLOR = {
  healthy: 'text-green-400',
  active: 'text-green-400',
  isolated: 'text-red-400',
  threat_investigating: 'text-amber',
  offline: 'text-mut',
  blocked: 'text-red-400',
}
const STATUS_BORDER = {
  healthy: 'border-green-500/30 bg-green-500/5',
  active: 'border-green-500/30 bg-green-500/5',
  isolated: 'border-red-500/30 bg-red-500/5',
  threat_investigating: 'border-amber/30 bg-amber/5',
  offline: 'border-line bg-bg2/40',
  blocked: 'border-red-500/30 bg-red-500/5',
}

function DeviceCard({ device, onAction }) {
  const [isolating, setIsolating] = useState(false)
  const status = (device.status || 'active').toLowerCase()
  const Icon = STATUS_ICON[status] || Monitor
  const color = STATUS_COLOR[status] || 'text-mut'
  const borderCls = STATUS_BORDER[status] || 'border-line'

  const handleIsolate = async () => {
    if (status === 'isolated') return
    if (!window.confirm(`Isolate ${device.label || device.id}? This will cut it from the network mesh.`)) return
    setIsolating(true)
    try {
      await isolate(device.id)
      if (onAction) onAction(device.id, 'isolated')
    } catch {
      alert('Isolation failed — check backend.')
    } finally {
      setIsolating(false)
    }
  }

  return (
    <Card className={`p-4 border ${borderCls}`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${borderCls}`}>
            <Monitor size={16} className={color} />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-tx">{device.label || device.id}</p>
            <p className="text-[10.5px] font-mono text-mut">{device.ip || '—'}</p>
          </div>
        </div>
        <div className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BORDER[status]} ${color}`}>
          <Icon size={10} />
          {status.replace(/_/g, ' ')}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3 text-[11px]">
        <div>
          <p className="text-mut mb-0.5">Type</p>
          <p className="text-tx capitalize">{device.type || 'endpoint'}</p>
        </div>
        <div>
          <p className="text-mut mb-0.5">Health</p>
          <p className={`font-bold ${device.health_score > 80 ? 'text-green-400' : device.health_score > 50 ? 'text-amber' : 'text-red-400'}`}>
            {device.health_score ?? '—'}
            {device.health_score != null ? '/100' : ''}
          </p>
        </div>
        {device.last_seen && (
          <div className="col-span-2">
            <p className="text-mut mb-0.5">Last Seen</p>
            <p className="text-tx">{device.last_seen}</p>
          </div>
        )}
      </div>

      {status !== 'isolated' && status !== 'blocked' && (
        <button
          onClick={handleIsolate}
          disabled={isolating}
          className="btn w-full justify-center text-[11px] border-amber/30 text-amber hover:bg-amber/10 hover:border-amber disabled:opacity-40"
        >
          <Shield size={11} />
          {isolating ? 'Isolating…' : 'Isolate Device'}
        </button>
      )}
      {(status === 'isolated' || status === 'blocked') && (
        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/5 py-1.5 text-[11px] text-red-400">
          <XCircle size={11} /> Device is isolated from mesh
        </div>
      )}
    </Card>
  )
}

export default function Devices() {
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getDevices()
      setDevices(res.devices || [])
    } catch {
      setError('Cannot reach backend. Make sure it is running.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  const handleAction = (id, newStatus) => {
    setDevices((prev) => prev.map((d) => d.id === id ? { ...d, status: newStatus } : d))
  }

  const filtered = devices
    .filter((d) => filter === 'ALL' || (d.status || 'active').toLowerCase() === filter.toLowerCase())
    .filter((d) => {
      if (!search) return true
      const q = search.toLowerCase()
      return (d.label || '').toLowerCase().includes(q) || (d.ip || '').toLowerCase().includes(q) || (d.type || '').toLowerCase().includes(q)
    })

  const counts = {
    healthy: devices.filter((d) => ['healthy', 'active'].includes((d.status || 'active').toLowerCase())).length,
    threat: devices.filter((d) => d.status === 'threat_investigating').length,
    isolated: devices.filter((d) => ['isolated', 'blocked'].includes((d.status || '').toLowerCase())).length,
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <Monitor size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Device Inventory</h1>
          </div>
          <p className="text-mut text-[12px]">All network endpoints tracked by the NetShadow mesh. Auto-refreshes every 15s.</p>
        </div>
        <button onClick={load} disabled={loading} className="btn text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3">
          <div className="flex items-center gap-1.5 mb-1"><CheckCircle2 size={12} className="text-green-400" /><span className="text-[11px] text-mut">Online</span></div>
          <p className="text-2xl font-bold text-green-400">{counts.healthy}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-1.5 mb-1"><AlertTriangle size={12} className="text-amber" /><span className="text-[11px] text-mut">Under Threat</span></div>
          <p className="text-2xl font-bold text-amber">{counts.threat}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-1.5 mb-1"><XCircle size={12} className="text-red-400" /><span className="text-[11px] text-mut">Isolated</span></div>
          <p className="text-2xl font-bold text-red-400">{counts.isolated}</p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1">
          {['ALL', 'active', 'threat_investigating', 'isolated'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s === filter ? 'ALL' : s)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-all capitalize ${
                filter === s ? 'bg-amber text-[#1a1207] font-bold' : 'text-mut hover:text-tx'
              }`}
            >
              {s === 'threat_investigating' ? 'Threat' : s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1.5">
          <Filter size={12} className="text-mut" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or IP…"
            className="bg-transparent text-[12px] text-tx placeholder:text-mut outline-none w-44"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-bad/30 bg-bad/5 px-4 py-4 text-[12px] text-bad flex items-center gap-2">
          <AlertTriangle size={14} /> {error}
        </div>
      )}

      {loading && !devices.length && (
        <div className="text-center py-10 text-[12px] text-mut animate-pulse">Loading devices…</div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-center py-10 text-[12px] text-mut">
          <Monitor size={28} className="mx-auto mb-2 opacity-30" />
          <p>{devices.length === 0
            ? 'No devices found. Devices appear automatically when the sensor sends telemetry.'
            : 'No devices match the filter.'
          }</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((d, i) => (
          <DeviceCard key={d.id || i} device={d} onAction={handleAction} />
        ))}
      </div>
    </div>
  )
}
