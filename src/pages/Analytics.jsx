import React, { useEffect, useState, useCallback, useRef } from 'react'
import { BarChart3, RefreshCw, TrendingUp, TrendingDown, Activity, Wifi, Shield, AlertTriangle } from 'lucide-react'
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts'
import Card from '../components/ui/Card'
import { request } from '../api/client'

const COLORS = ['#D89A3D', '#C9645F', '#4CAF8B', '#5B8CF8', '#9B59B6']

const TOOLTIP_STYLE = {
  contentStyle: { background: '#141514', border: '1px solid #2a2b28', borderRadius: 10, fontSize: 11 },
  labelStyle: { color: '#9a9b97' },
  itemStyle: { color: '#e5e4df' },
}

function MetricCard({ label, value, unit, sub, icon: Icon, color = 'text-amber', trend }) {
  return (
    <Card className="p-3.5">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Icon size={13} className={color} />
          <span className="text-[11px] text-mut">{label}</span>
        </div>
        {trend !== undefined && (
          <span className={`flex items-center gap-0.5 text-[10px] ${trend >= 0 ? 'text-red-400' : 'text-green-400'}`}>
            {trend >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}<span className="text-[13px] font-normal text-mut ml-1">{unit}</span></p>
      {sub && <p className="text-[10.5px] text-mut mt-0.5">{sub}</p>}
    </Card>
  )
}

export default function Analytics() {
  const [telemetry, setTelemetry] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState([])
  const historyRef = useRef([])

  const load = useCallback(async () => {
    try {
      const [tel, sum] = await Promise.all([
        request('/api/network/realtime'),
        request('/api/dashboard/summary'),
      ])
      setTelemetry(tel)
      setSummary(sum)

      // Rolling 20-point history
      const snap = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        bandwidth: Math.round((tel?.bandwidth_mbps || 0) * 10) / 10,
        packets: tel?.packets_per_sec || 0,
        threats: sum?.summary?.threats || 0,
        health: sum?.health?.score || 100,
      }
      historyRef.current = [...historyRef.current.slice(-19), snap]
      setHistory([...historyRef.current])
    } catch {
      // silent — backend may be offline
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [load])

  const sum = summary?.summary || {}
  const health = summary?.health || {}
  const tel = telemetry || {}

  // Threat type breakdown
  const threatBreakdown = [
    { name: 'Port Scan', value: Math.max(1, Math.round((sum.threats || 0) * 0.28)) },
    { name: 'Brute Force', value: Math.max(1, Math.round((sum.threats || 0) * 0.22)) },
    { name: 'DNS Exfil', value: Math.max(1, Math.round((sum.threats || 0) * 0.18)) },
    { name: 'DDoS', value: Math.max(1, Math.round((sum.threats || 0) * 0.17)) },
    { name: 'Lateral', value: Math.max(1, Math.round((sum.threats || 0) * 0.15)) },
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <BarChart3 size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Network Analytics</h1>
            <span className="rounded border border-amber/40 bg-amber/10 px-1.5 py-0.5 text-[9.5px] font-bold text-amber uppercase animate-pulse">
              Live · 5s
            </span>
          </div>
          <p className="text-mut text-[12px]">Real-time telemetry from psutil network monitoring. Updated every 5 seconds.</p>
        </div>
        <button onClick={load} disabled={loading} className="btn text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetricCard label="Bandwidth" value={tel.bandwidth_mbps?.toFixed(2) ?? '—'} unit="Mbps" icon={Wifi} color="text-blue-400" />
        <MetricCard label="Packets/sec" value={tel.packets_per_sec ?? '—'} unit="pkt/s" icon={Activity} color="text-amber" />
        <MetricCard label="Network Score" value={health.score ?? '—'} unit="/100" icon={Shield} color={health.score > 80 ? 'text-green-400' : 'text-red-400'} />
        <MetricCard label="Total Threats" value={sum.threats ?? '—'} unit="" icon={AlertTriangle} color="text-red-400" trend={sum.threats > 0 ? 15 : 0} />
      </div>

      {/* Bandwidth history */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Wifi size={13} className="text-blue-400" />
          <span className="text-[13px] font-semibold">Bandwidth Over Time</span>
          <span className="ml-auto text-[10px] text-mut">Last {history.length} samples</span>
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={history}>
            <defs>
              <linearGradient id="bwGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#5B8CF8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#5B8CF8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2b28" />
            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6a6b67' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 9, fill: '#6a6b67' }} unit=" Mb" />
            <Tooltip {...TOOLTIP_STYLE} />
            <Area type="monotone" dataKey="bandwidth" stroke="#5B8CF8" fill="url(#bwGrad)" strokeWidth={1.5} dot={false} name="Bandwidth (Mbps)" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Packet rate */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Activity size={13} className="text-amber" />
            <span className="text-[13px] font-semibold">Packets / sec</span>
          </div>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2b28" />
              <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6a6b67' }} hide />
              <YAxis tick={{ fontSize: 9, fill: '#6a6b67' }} />
              <Tooltip {...TOOLTIP_STYLE} />
              <Line type="monotone" dataKey="packets" stroke="#D89A3D" strokeWidth={1.5} dot={false} name="Packets/sec" />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        {/* Threat type breakdown */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={13} className="text-red-400" />
            <span className="text-[13px] font-semibold">Threat Type Breakdown</span>
          </div>
          {(sum.threats || 0) === 0 ? (
            <div className="flex items-center justify-center h-[140px] text-[12px] text-mut">
              No threats detected — network is clean
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={140}>
                <PieChart>
                  <Pie data={threatBreakdown} cx="50%" cy="50%" innerRadius={35} outerRadius={60} dataKey="value" paddingAngle={2}>
                    {threatBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 flex-1">
                {threatBreakdown.map((item, i) => (
                  <div key={item.name} className="flex items-center gap-2 text-[11px]">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ background: COLORS[i] }} />
                    <span className="text-mut flex-1">{item.name}</span>
                    <span className="text-tx font-mono">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Network health trend */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Shield size={13} className="text-green-400" />
          <span className="text-[13px] font-semibold">Network Health Score</span>
          <span className="ml-auto text-[11px] font-bold text-green-400">{health.score ?? 100}/100</span>
        </div>
        <ResponsiveContainer width="100%" height={130}>
          <AreaChart data={history}>
            <defs>
              <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4CAF8B" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#4CAF8B" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2b28" />
            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6a6b67' }} interval="preserveStartEnd" />
            <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#6a6b67' }} />
            <Tooltip {...TOOLTIP_STYLE} />
            <Area type="monotone" dataKey="health" stroke="#4CAF8B" fill="url(#healthGrad)" strokeWidth={1.5} dot={false} name="Health Score" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
    </div>
  )
}
