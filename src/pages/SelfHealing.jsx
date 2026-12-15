import React, { useEffect, useState, useCallback } from 'react'
import { HeartPulse, RefreshCw, Shield, Ban, RotateCcw, AlertTriangle, CheckCircle2, Clock, Zap } from 'lucide-react'
import {
  getActions,
  getStatus,
  isolate,
  blockIp,
  rollback,
  sendEndpointCommand,
  getEndpointCommandStatus,
} from '../api/selfHealing'
import Card from '../components/ui/Card'

const ACTION_ICON = {
  BLOCK_IP: Ban,
  ISOLATE: Shield,
  ROLLBACK: RotateCcw,
  FLUSH_DNS: Zap,
}

function ActionRow({ action, onRollback }) {
  const [rolling, setRolling] = useState(false)
  const Icon = ACTION_ICON[action.action_type] || Shield
  const canRollback = action.action_type === 'BLOCK_IP' && action.status !== 'rolled_back'

  const handleRollback = async () => {
    if (!window.confirm(`Rollback action ${action.id}? This will remove the firewall rule.`)) return
    setRolling(true)
    try {
      await rollback(action.id)
      if (onRollback) onRollback(action.id)
    } catch {
      alert('Rollback failed — check backend.')
    } finally {
      setRolling(false)
    }
  }

  return (
    <div className="flex items-center gap-3 border-b border-line/60 last:border-0 px-4 py-3 hover:bg-panel/50 transition-colors">
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
        action.status === 'rolled_back'
          ? 'border-mut/30 bg-bg2 text-mut'
          : 'border-amber/40 bg-amber/10 text-amber'
      }`}>
        <Icon size={14} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[12.5px] font-medium text-tx truncate">
          {action.action_type?.replace(/_/g, ' ')} — <span className="font-mono text-amber2">{action.target || action.device_id || '—'}</span>
        </p>
        <p className="text-[10.5px] text-mut flex items-center gap-2 mt-0.5">
          <Clock size={10} /> {action.timestamp || '—'}
          &nbsp;·&nbsp;
          {action.real_enforcement?.method || action.enforcement || 'SDN Mesh Layer'}
        </p>
      </div>

      <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
        action.status === 'rolled_back'
          ? 'border-mut/30 text-mut'
          : 'border-ok/40 bg-ok/10 text-ok'
      }`}>
        {action.status || 'active'}
      </span>

      {canRollback && (
        <button
          onClick={handleRollback}
          disabled={rolling}
          className="shrink-0 btn text-[10px] py-0.5 px-2 border-amber/40 text-amber hover:bg-amber/10 disabled:opacity-40"
        >
          <RotateCcw size={10} />
          {rolling ? '…' : 'Rollback'}
        </button>
      )}
    </div>
  )
}

export default function SelfHealing() {
  const [actions, setActions] = useState([])
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [blockIpInput, setBlockIpInput] = useState('')
  const [isolateInput, setIsolateInput] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [actionMsg, setActionMsg] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [a, s] = await Promise.all([getActions(), getStatus()])
      setActions(a.actions || [])
      setStatus(s)
    } catch {
      setError('Cannot reach backend. Make sure it is running.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const t = setInterval(load, 12000)
    return () => clearInterval(t)
  }, [load])

  const handleBlockIp = async () => {
  const ip = blockIpInput.trim();

  if (!ip) return;

  if (!window.confirm(`Send a firewall block command for ${ip} to the endpoint agent?`)) {
    return;
  }

  setActionLoading(true);
  setActionMsg('');
  setError('');

  try {
    const response = await sendEndpointCommand(
      'host-SJVICKY',
      'BLOCK_IP',
      ip
    );

    const commandId = response?.command?.command_id;

    if (!commandId) {
      throw new Error('Backend did not return a command ID.');
    }

   setActionMsg({
  type: 'ok',
  text: `Command queued for ${ip}. Waiting for endpoint agent...`
});
    setBlockIpInput('');

    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2000));

      const statusResponse = await getEndpointCommandStatus(commandId);
      const commandStatus = statusResponse?.command?.status;
      const result = statusResponse?.result;
if (commandStatus === 'completed' && result?.success === true) {
  setActionMsg({
  type: 'ok',
  text: `SUCCESS: ${result.message || `IP ${ip} blocked by endpoint agent.`}`
});
  load();
  return;
}

if (commandStatus === 'completed' && result?.success === false) {
  throw new Error(result.message || 'Endpoint agent reported failure.');
}

      if (commandStatus === 'failed') {
        throw new Error(result?.message || 'Endpoint agent failed to block the IP.');
      }
    }

    setActionMsg({
  type: 'bad',
  text: `Command is still pending. Check again later. Command ID: ${commandId}`
});
  } catch (err) {
    setError(err.message || 'Endpoint command failed.');
  } finally {
    setActionLoading(false);
  }
};

  const handleIsolate = async () => {
    if (!isolateInput.trim()) return
    if (!window.confirm(`Isolate device: ${isolateInput.trim()}? This will cut it off from the mesh.`)) return
    setActionLoading(true)
    setActionMsg(null)
    try {
      await isolate(isolateInput.trim())
      setActionMsg({ type: 'ok', text: `Device ${isolateInput.trim()} isolated from network mesh.` })
      setIsolateInput('')
      load()
    } catch {
      setActionMsg({ type: 'bad', text: 'Isolate request failed.' })
    } finally {
      setActionLoading(false)
    }
  }

  const steps = status?.steps || []
  const stats = status?.stats || {}

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <HeartPulse size={18} className="text-amber" />
            <h1 className="text-xl font-semibold tracking-tight">Self-Healing Engine</h1>
            <span className="rounded border border-ok/40 bg-ok/10 px-1.5 py-0.5 text-[9.5px] font-bold text-ok uppercase">
              {status?.status || 'Active'}
            </span>
          </div>
          <p className="text-mut text-[12px]">Autonomous threat containment, IP blocking, device isolation and rollback management.</p>
        </div>
        <button onClick={load} disabled={loading} className="btn text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Actions', val: stats.total_actions ?? actions.length, color: 'text-amber' },
          { label: 'IPs Blocked', val: stats.ips_blocked ?? actions.filter(a => a.action_type === 'BLOCK_IP' && a.status !== 'rolled_back').length, color: 'text-red-400' },
          { label: 'Devices Isolated', val: stats.devices_isolated ?? actions.filter(a => a.action_type === 'ISOLATE').length, color: 'text-orange-400' },
          { label: 'Rolled Back', val: stats.rolled_back ?? actions.filter(a => a.status === 'rolled_back').length, color: 'text-blue-400' },
        ].map(({ label, val, color }) => (
          <Card key={label} className="p-3">
            <p className="text-[11px] text-mut mb-1">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{val ?? 0}</p>
          </Card>
        ))}
      </div>

      {/* Manual Control Panel */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Shield size={14} className="text-amber" />
          <span className="text-[13px] font-semibold">Manual Enforcement Controls</span>
          <span className="text-[10px] text-mut ml-auto">Use with caution — applies real OS-level rules</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[11px] text-mut font-medium uppercase tracking-wide">Block IP Address</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={blockIpInput}
                onChange={(e) => setBlockIpInput(e.target.value)}
                placeholder="e.g. 192.168.1.99"
                className="flex-1 rounded-lg border border-line bg-bg2 px-3 py-1.5 text-[12px] text-tx font-mono placeholder:text-mut outline-none focus:border-amber"
                onKeyDown={(e) => e.key === 'Enter' && handleBlockIp()}
              />
              <button
                onClick={handleBlockIp}
                disabled={!blockIpInput.trim() || actionLoading}
                className="btn text-[11px] border-bad/50 text-bad hover:bg-bad/20 hover:border-bad disabled:opacity-40"
              >
                <Ban size={12} /> Block
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] text-mut font-medium uppercase tracking-wide">Isolate Device</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={isolateInput}
                onChange={(e) => setIsolateInput(e.target.value)}
                placeholder="e.g. WORKSTATION-24"
                className="flex-1 rounded-lg border border-line bg-bg2 px-3 py-1.5 text-[12px] text-tx font-mono placeholder:text-mut outline-none focus:border-amber"
                onKeyDown={(e) => e.key === 'Enter' && handleIsolate()}
              />
              <button
                onClick={handleIsolate}
                disabled={!isolateInput.trim() || actionLoading}
                className="btn text-[11px] border-amber/50 text-amber hover:bg-amber/10 disabled:opacity-40"
              >
                <Shield size={12} /> Isolate
              </button>
            </div>
          </div>
        </div>

        {actionMsg && (
          <div className={`mt-3 rounded-lg border px-3 py-2 text-[11.5px] flex items-center gap-2 ${
            actionMsg.type === 'ok'
              ? 'border-ok/30 bg-ok/5 text-ok'
              : 'border-bad/30 bg-bad/5 text-bad'
          }`}>
            {actionMsg.type === 'ok' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {actionMsg.text}
          </div>
        )}
      </Card>

      {/* Healing Steps Pipeline */}
      {steps.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Zap size={14} className="text-amber" />
            <span className="text-[13px] font-semibold">Active Response Pipeline</span>
          </div>
          <div className="flex flex-wrap gap-2">
            
{steps.map((step, i) => (
  <div key={i} className="flex items-center gap-1.5">
    <div className="rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-[11px] font-medium text-ok flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <CheckCircle2 size={11} />
        <span>
          {typeof step === 'string' ? step : step?.title || 'Response step'}
        </span>
      </div>

      {typeof step === 'object' && step?.detail && (
        <span className="text-mut font-normal">
          {step.detail}
        </span>
      )}

      {typeof step === 'object' && step?.time && (
        <span className="text-mut font-normal text-[10px]">
          {step.time}
        </span>
      )}
    </div>

    {i < steps.length - 1 && (
      <span className="text-mut text-xs">→</span>
    )}
  </div>
))}

          </div>
        </Card>
      )}

      {/* Action History */}
      <Card hoverGlow={false} className="p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <HeartPulse size={13} className="text-amber" />
          <span className="text-[12px] font-semibold">Action History — {actions.length} records</span>
          <span className="ml-auto text-[10px] text-mut">Click Rollback to undo a block</span>
        </div>

        {error && (
          <div className="px-4 py-6 text-center text-[12px] text-bad">
            <AlertTriangle size={24} className="mx-auto mb-2 opacity-60" /> {error}
          </div>
        )}

        {loading && !actions.length && (
          <div className="px-4 py-8 text-center text-[12px] text-mut animate-pulse">Loading actions…</div>
        )}

        {!loading && !error && actions.length === 0 && (
          <div className="px-4 py-10 text-center text-[12px] text-mut">
            <HeartPulse size={28} className="mx-auto mb-2 opacity-30" />
            <p>No healing actions recorded yet. Actions appear when threats trigger auto-remediation.</p>
          </div>
        )}

        <div>
          {actions.map((a, i) => (
            <ActionRow
              key={a.id || i}
              action={a}
              onRollback={(id) => setActions((prev) => prev.map((x) => x.id === id ? { ...x, status: 'rolled_back' } : x))}
            />
          ))}
        </div>
      </Card>
    </div>
  )
}
