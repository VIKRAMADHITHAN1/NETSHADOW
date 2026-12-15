import React, { useState } from 'react'
import { Flame, ShieldAlert, Sparkles, Zap, Radio, CheckCircle2 } from 'lucide-react'
import Button from '../ui/Button'
import { BASE } from '../../api/client'

export default function SIHDemoControls({ onAttackInjected, onAutoHealed, sensorStatus }) {
  const [loading, setLoading] = useState(false)
  const [log, setLog] = useState('')
  const [attackType, setAttackType] = useState('DNS Tunneling Exfiltration')

  const triggerAttack = async (type = attackType) => {
    setLoading(true)
    setLog(`[DEMO SIMULATION] Injecting intrusion vector: ${type}...`)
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
      setLog(`⚠️ Breach detected: ${data.message}`)
      if (onAttackInjected) onAttackInjected(data.event)
    } catch (err) {
      setLog('Could not reach backend simulation endpoint.')
    } finally {
      setLoading(false)
    }
  }

  const triggerAutoHeal = async () => {
    setLoading(true)
    setLog('[AUTONOMOUS MITIGATION] Initiating closed-loop self-healing response...')
    try {
      const url = BASE ? `${BASE}/api/simulate/auto-heal` : '/api/simulate/auto-heal'
      const res = await fetch(url, {
        method: 'POST',
      })
      const data = await res.json()
      setLog(`🛡️ Autonomous Response Complete: ${data.message}`)
      if (onAutoHealed) onAutoHealed(data.action)
    } catch (err) {
      setLog('Could not trigger self-healing.')
    } finally {
      setLoading(false)
    }
  }

  const isSensorOnline = sensorStatus?.status === 'CONNECTED'

  return (
    <div className="relative col-span-12 overflow-hidden rounded-2xl border border-amber/40 bg-gradient-to-r from-[#17140e] via-[#121312] to-[#16120d] p-3.5 shadow-xl">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber bg-amber/20 text-amber2 shadow-[0_0_10px_rgba(216,154,61,0.4)]">
            <Zap size={16} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-xs uppercase tracking-wider text-amber2">
                Smart India Hackathon 2026 — Live Interactive Demo Suite
              </b>
              <span className="rounded bg-amber/20 px-1.5 py-0.2 text-[9.5px] font-mono text-amber">
                CLOSED-LOOP AI
              </span>
              {isSensorOnline ? (
                <span className="flex items-center gap-1 rounded border border-ok/50 bg-ok/10 px-1.5 text-[9.5px] font-mono text-ok">
                  <Radio size={10} className="animate-pulse" />
                  SENSOR: {sensorStatus.sensor_id} ({sensorStatus.source})
                </span>
              ) : (
                <span className="rounded border border-line bg-panel px-1.5 text-[9.5px] font-mono text-tx2">
                  SENSOR: STANDBY
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-tx2">
              Inject synthetic intrusion vectors or ingest live Suricata/Zeek sensor telemetry to evaluate real-time containment & network score recovery.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={attackType}
            onChange={(e) => setAttackType(e.target.value)}
            className="rounded-lg border border-line bg-panel px-2 py-1 text-xs text-tx outline-none focus:border-amber"
          >
            <option value="DNS Tunneling Exfiltration">DNS Tunneling Exfiltration</option>
            <option value="Ransomware Lateral Sweep">Ransomware Lateral Sweep</option>
            <option value="SYN Flood Volumetric DDoS">SYN Flood Volumetric DDoS</option>
            <option value="SSH Brute Force Intrusion">SSH Brute Force Intrusion</option>
          </select>

          <Button
            onClick={() => triggerAttack()}
            disabled={loading}
            className="border-bad/60 bg-bad/20 text-bad hover:bg-bad/30 hover:border-bad text-xs py-1 px-3 shadow-[0_0_10px_rgba(201,100,95,0.2)]"
          >
            <Flame size={13} className="text-bad" />
            Inject Attack (Demo)
          </Button>

          <Button
            onClick={triggerAutoHeal}
            disabled={loading}
            variant="primary"
            className="text-xs py-1 px-3 shadow-[0_0_12px_rgba(242,178,76,0.3)]"
          >
            <ShieldAlert size={13} />
            Autonomous Self-Heal
          </Button>
        </div>
      </div>

      {log && (
        <div className="relative z-10 mt-2.5 flex items-center justify-between rounded-lg border border-line/70 bg-bg2/90 px-3 py-1.5 text-xs font-mono text-tx2">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-amber animate-ping" />
            {log}
          </span>
          <button
            onClick={() => setLog('')}
            className="text-[10px] text-mut hover:text-tx"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}
