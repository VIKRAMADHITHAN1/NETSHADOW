import React, { useEffect, useState, useRef, useCallback } from 'react'
import { Activity, Radio, RefreshCw, Filter, AlertTriangle, Shield, CheckCircle2, Info } from 'lucide-react'
import { request } from '../api/client'
import Card from '../components/ui/Card'

const TYPE_COLOR = {
  THREAT_DETECTED: { dot: 'bg-red-400 animate-pulse', badge: 'border-red-500/40 bg-red-500/10 text-red-400', label: 'Threat' },
  HEALING_COMPLETED: { dot: 'bg-green-400', badge: 'border-green-500/40 bg-green-500/10 text-green-400', label: 'Healed' },
  HEALING_STARTED: { dot: 'bg-amber animate-pulse', badge: 'border-amber/40 bg-amber/10 text-amber', label: 'Healing' },
  NETWORK_EVENT: { dot: 'bg-blue-400', badge: 'border-blue-500/40 bg-blue-500/10 text-blue-400', label: 'Network' },
  SENSOR_ONLINE: { dot: 'bg-ok', badge: 'border-ok/40 bg-ok/10 text-ok', label: 'Sensor' },
  SENSOR_OFFLINE: { dot: 'bg-mut', badge: 'border-line text-mut', label: 'Sensor' },
  ROLLBACK_ACTION: { dot: 'bg-purple-400', badge: 'border-purple-500/40 bg-purple-500/10 text-purple-400', label: 'Rollback' },
  METRIC_UPDATE: { dot: 'bg-cyan-400', badge: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-400', label: 'Metric' },
  SYSTEM: { dot: 'bg-mut', badge: 'border-line text-mut', label: 'System' },
}

function formatMsg(entry) {
  switch (entry.type) {
    case 'THREAT_DETECTED':
      return `Threat detected from ${entry.event?.source || entry.event?.src_ip || '?'} — ${entry.event?.event || entry.event?.signature || 'Network anomaly'}`
    case 'HEALING_COMPLETED':
      return `Self-healing complete — ${entry.action?.target || '?'} ${entry.action?.action_type?.replace(/_/g, ' ') || 'contained'}`
    case 'HEALING_STARTED':
      return `Healing initiated on ${entry.target || '?'} — ${entry.action || 'Quarantine'}`
    case 'NETWORK_EVENT':
      return `Network event: ${entry.event?.event || entry.event?.src_ip || 'Observed'}`
    case 'ROLLBACK_ACTION':
      return `Action rolled back — ${entry.result?.target || '?'}`
    case 'METRIC_UPDATE':
      return `System metrics updated — bandwidth ${entry.data?.bandwidth_mbps?.toFixed(2) || '?'} Mbps`
    default:
      return entry.message || entry.type || 'Event received'
  }
}

export default function ActivityLog() {
  const [events, setEvents] = useState([])
  const [filter, setFilter] = useState('ALL')
  const [wsStatus, setWsStatus] = useState('CONNECTING')
  const wsRef = useRef(null)
  const bottomRef = useRef(null)
  const MAX = 200

  const addEvent = useCallback((entry) => {
    setEvents((prev) => {
      const updated = [{ ...entry, _at: new Date().toLocaleTimeString() }, ...prev].slice(0, MAX)
      return updated
    })
  }, [])

  // WebSocket live feed
  useEffect(() => {
    const wsBase = import.meta.env.VITE_WS_URL
      || (import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000')
          .replace(/^https/, 'wss').replace(/^http/, 'ws')
    const wsUrl = wsBase.endsWith('/ws/telemetry') ? wsBase : `${wsBase}/ws/telemetry`

    let ws
    let retryTimer

    const connect = () => {
      ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setWsStatus('LIVE')
        addEvent({ type: 'SYSTEM', message: 'Connected to NetShadow WebSocket feed.' })
      }
      ws.onmessage = (e) => {
  try {
    const data = JSON.parse(e.data)

    // Ignore routine telemetry messages in the activity timeline.
    // Keep actual security and system events.
    if (
      data.type !== 'TELEMETRY_HEARTBEAT' &&
      data.type !== 'INITIAL_STATE'
    ) {
      addEvent(data)
    }
  } catch (error) {
    console.error('Invalid WebSocket message:', error)
  }
}

      ws.onclose = () => {
        setWsStatus('RECONNECTING')
        retryTimer = setTimeout(connect, 3000)
      }

      ws.onerror = () => {
        setWsStatus('OFFLINE')
      }
    }

    connect()
    return () => {
      clearTimeout(retryTimer)
      ws?.close()
    }
  }, [addEvent])

  // Load recent threats from REST as seed data
  useEffect(() => {
    request('/api/threats').then((res) => {
      const threats = (res.threats || []).slice(0, 20)
      threats.forEach((t) => addEvent({ type: 'THREAT_DETECTED', event: t, _at: t.time || '—' }))
    }).catch(() => {})
  }, [addEvent])

  const filtered = filter === 'ALL'
    ? events
    : events.filter((e) => e.type === filter)

  const statusColor = {
    LIVE: 'text-ok border-ok/40 bg-ok/10',
    CONNECTING: 'text-amber border-amber/40 bg-amber/10',
    RECONNECTING: 'text-amber border-amber/40 bg-amber/10',
    OFFLINE: 'text-mut border-line',
  }[wsStatus] || 'text-mut border-line'

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <Activity size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Activity Log</h1>
            <span className={`flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${statusColor}`}>
              <Radio size={9} className={wsStatus === 'LIVE' ? 'animate-pulse' : ''} />
              {wsStatus}
            </span>
          </div>
          <p className="text-mut text-[12px]">Live stream of all security events, healing actions, and sensor telemetry via WebSocket.</p>
        </div>
        <button onClick={() => setEvents([])} className="btn text-xs text-mut hover:text-bad">
          Clear Log
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1">
          {['ALL', 'THREAT_DETECTED', 'HEALING_COMPLETED', 'NETWORK_EVENT', 'SYSTEM'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                filter === s ? 'bg-amber text-[#1a1207] font-bold' : 'text-mut hover:text-tx'
              }`}
            >
              {s === 'ALL' ? 'All' : (TYPE_COLOR[s]?.label || s)}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-mut ml-auto">{filtered.length} events</span>
      </div>

      {/* Event stream */}
      <Card hoverGlow={false} className="p-0 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <Radio size={12} className={wsStatus === 'LIVE' ? 'text-ok animate-pulse' : 'text-mut'} />
          <span className="text-[12px] font-semibold">Live Event Stream</span>
          <span className="ml-auto text-[10px] text-mut font-mono">max {MAX} events in memory</span>
        </div>

        {wsStatus !== 'LIVE' && events.length === 0 && (
          <div className="px-4 py-10 text-center text-[12px] text-mut">
            <Radio size={28} className="mx-auto mb-2 opacity-30" />
            <p>Connecting to WebSocket…</p>
            <p className="text-[11px] mt-1">Make sure the backend is running: <code className="text-amber">python -m uvicorn backend.main:app --port 8000</code></p>
          </div>
        )}

        <div className="max-h-[600px] overflow-y-auto">
          {filtered.map((ev, i) => {
            const style = TYPE_COLOR[ev.type] || TYPE_COLOR.SYSTEM
            return (
              <div key={i} className="flex items-start gap-3 border-b border-line/40 last:border-0 px-4 py-2.5 hover:bg-panel/40 transition-colors">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] text-tx">{formatMsg(ev)}</p>
                  <p className="text-[10px] text-mut mt-0.5 font-mono">{ev._at}</p>
                </div>
                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${style.badge}`}>
                  {style.label}
                </span>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
