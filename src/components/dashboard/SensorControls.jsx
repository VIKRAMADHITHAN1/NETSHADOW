import React, { useState } from 'react'
import { Flame, ShieldAlert, Radio, Wifi, WifiOff, Zap, CheckCircle2 } from 'lucide-react'
import Button from '../ui/Button'
import { BASE } from '../../api/client'

const ATTACK_VECTORS = [
  'DNS Tunneling Exfiltration',
  'Ransomware Lateral Sweep',
  'SYN Flood Volumetric DDoS',
  'SSH Brute Force Intrusion',
  'ARP Spoofing',
  'ICMP Flood',
  'SQL Injection Probe',
]

export default function SensorControls({ onAttackInjected, onAutoHealed, sensorStatus }) {
  const [loading, setLoading] = useState(false)
  const [log, setLog] = useState('')
  const [logType, setLogType] = useState('info') // 'ok' | 'bad' | 'info'
  const [attackType, setAttackType] = useState(ATTACK_VECTORS[0])

  const isSensorOnline = sensorStatus?.status === 'CONNECTED'

  const triggerAttack = async (type = attackType) => {
    setLoading(true)
    setLog(`Injecting test vector: ${type}…`)
    setLogType('info')
    try {
      const url = BASE ? `${BASE}/api/simulate/attack` : '/api/simulate/attack'
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attack_type: type,
          target: 'WORKSTATION-24',
          source_ip: '185.220.101.5',
          severity: 'CRITICAL',
        }),
      })
      const data = await res.json()
      setLog(`Threat injected — ${data.message}`)
      setLogType('bad')
      if (onAttackInjected) onAttackInjected(data.event)
    } catch {
      setLog('Backend unreachable — start with: python -m uvicorn backend.main:app --port 8000')
      setLogType('bad')
    } finally {
      setLoading(false)
    }
  }

  const triggerAutoHeal = async () => {
    setLoading(true)
    setLog('Initiating autonomous closed-loop response…')
    setLogType('info')
    try {
      const url = BASE ? `${BASE}/api/simulate/auto-heal` : '/api/simulate/auto-heal'
      const res = await fetch(url, { method: 'POST' })
      const data = await res.json()
      setLog(`Response complete — ${data.message}`)
      setLogType('ok')
      if (onAutoHealed) onAutoHealed(data.action)
    } catch {
      setLog('Self-healing request failed.')
      setLogType('bad')
    } finally {
      setLoading(false)
    }
  }

  const logColor = logType === 'ok' ? 'text-ok' : logType === 'bad' ? 'text-bad' : 'text-tx2'
  const logBorder = logType === 'ok' ? 'border-ok/30' : logType === 'bad' ? 'border-bad/30' : 'border-line/70'

  return (
    <div className="relative col-span-12 overflow-hidden rounded-2xl border border-line/60 bg-gradient-to-r from-[#141514] via-[#121312] to-[#141514] p-3.5 shadow-lg">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Status */}
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber/50 bg-amber/15 text-amber shadow-[0_0_8px_rgba(216,154,61,0.3)]">
            <Zap size={15} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-xs uppercase tracking-widest text-amber2">NetShadow Threat Simulation</b>
              <span className="rounded bg-panel border border-line px-1.5 py-0.5 text-[9.5px] font-mono text-mut">
                TEST VECTORS
              </span>

              {/* Sensor status badge */}
              {isSensorOnline ? (
                <span className="flex items-center gap-1 rounded border border-ok/50 bg-ok/10 px-1.5 text-[9.5px] font-mono text-ok">
                  <Radio size={9} className="animate-pulse" />
                  LIVE · {sensorStatus.sensor_id}
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded border border-line bg-panel px-1.5 text-[9.5px] font-mono text-mut">
                  <WifiOff size={9} />
                  SENSOR OFFLINE
                </span>
              )}
            </div>
            <p className="text-[11px] text-mut mt-0.5">
              {isSensorOnline
                ? `Live sensor active — ${sensorStatus?.events_count ?? 0} events ingested from ${sensorStatus?.source || 'host_agent'}`
                : 'Inject test vectors below, or start sensor/sensor.py to ingest real network data'}
            </p>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={attackType}
            onChange={(e) => setAttackType(e.target.value)}
            className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[11.5px] text-tx outline-none focus:border-amber cursor-pointer"
          >
            {ATTACK_VECTORS.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>

          <Button
            onClick={() => triggerAttack()}
            disabled={loading}
            className="border-bad/60 bg-bad/15 text-bad hover:bg-bad/25 hover:border-bad text-xs py-1.5 px-3"
          >
            <Flame size={12} className="text-bad" />
            Inject Test Vector
          </Button>

          <Button
            onClick={triggerAutoHeal}
            disabled={loading}
            variant="primary"
            className="text-xs py-1.5 px-3"
          >
            <ShieldAlert size={12} />
            Trigger Self-Heal
          </Button>
        </div>
      </div>

      {/* Log output */}
      {log && (
        <div className={`relative z-10 mt-2.5 flex items-center justify-between rounded-lg border ${logBorder} bg-bg2/90 px-3 py-1.5 text-[11.5px] font-mono ${logColor}`}>
          <span className="flex items-center gap-2">
            {logType === 'ok' && <CheckCircle2 size={11} />}
            {logType === 'bad' && <Flame size={11} />}
            {log}
          </span>
          <button onClick={() => setLog('')} className="text-[10px] text-mut hover:text-tx ml-3 shrink-0">✕</button>
        </div>
      )}
    </div>
  )
}
