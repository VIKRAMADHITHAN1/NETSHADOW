import { Globe, Radio, RefreshCw, Shield, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import DetectionIntelligence from '../components/dashboard/DetectionIntelligence'
import NetworkHealth from '../components/dashboard/NetworkHealth'
import SelfHealingStatus from '../components/dashboard/SelfHealingStatus'
import SummaryCards from '../components/dashboard/SummaryCards'
import ThreatActivity from '../components/dashboard/ThreatActivity'
import ThreatSources from '../components/dashboard/ThreatSources'
import ThreatTrend from '../components/dashboard/ThreatTrend'
import ThreatTypeTrends from '../components/dashboard/ThreatTypeTrends'
import SensorControls from '../components/dashboard/SensorControls'
import MeshGlobe3D from '../components/3d/MeshGlobe3D'
import Skeleton from '../components/ui/Skeleton'
import Button from '../components/ui/Button'
import { useDashboard } from '../hooks/useDashboard'
import { useLiveEvents } from '../hooks/useThreats'
import { useRealtimeTelemetry } from '../hooks/useRealtime'

const clock = () => new Date().toTimeString().slice(0, 8)

export default function Dashboard() {
  const { setDemo, setConnectionStatus } = useOutletContext()
  const { data, loading, demo, reload } = useDashboard()
  const [liveState, setLiveState] = useState(null)
  const [dynamicEvents, setDynamicEvents] = useState([])
  const [updated, setUpdated] = useState(clock)
  const [showMesh3D, setShowMesh3D] = useState(true)
  const [realtimeNetwork, setRealtimeNetwork] = useState(null)

  // Initialize liveState from fetch data
  useEffect(() => {
    if (data) {
      setLiveState(data)
      setDynamicEvents(data.events || [])
    }
  }, [data])

  useEffect(() => {
    if (!loading) setDemo(demo)
  }, [loading, demo, setDemo])

  // Handle Real-Time WebSockets and Supabase Broadcasts
  const handleRealtimeMessage = useCallback((msg) => {
    if (!msg) return
    const t = clock()
    setUpdated(t)

    if ((msg.type === 'THREAT_DETECTED' || msg.type === 'ATTACK_DETECTED' || msg.type === 'NETWORK_EVENT') && msg.event) {
      setDynamicEvents((prev) => [msg.event, ...prev.slice(0, 19)])
      if (msg.health) {
        setLiveState((prev) => (prev ? { ...prev, health: msg.health, summary: msg.summary || prev.summary } : prev))
      }
    } else if (msg.type === 'AUTO_HEAL_COMPLETE' || msg.type === 'HEALING_ACTION' || msg.type === 'HEALING_COMPLETED') {
      if (msg.health) {
        setLiveState((prev) => {
          if (!prev) return prev
          const updatedHealing = {
            ...prev.healing,
            steps: msg.healing_steps || prev.healing.steps,
            stats: { ...prev.healing.stats, ok: prev.healing.stats.ok + 1, actions: prev.healing.stats.actions + 1 },
          }
          return { ...prev, health: msg.health, healing: updatedHealing }
        })
      }
    } else if (msg.type === 'TELEMETRY_HEARTBEAT') {
      if (msg.health && msg.summary) {
        setLiveState((prev) => (prev ? { ...prev, health: msg.health, summary: msg.summary } : prev))
      }
      if (msg.realtime_network) {
        setRealtimeNetwork(msg.realtime_network)
      }
    }
  }, [])

  const { connectionStatus, sensorStatus } = useRealtimeTelemetry(handleRealtimeMessage)

  // Sync connectionStatus up to AppLayout's Header
  useEffect(() => {
    if (setConnectionStatus) {
      setConnectionStatus(connectionStatus)
    }
  }, [connectionStatus, setConnectionStatus])

  const refresh = () => {
    reload()
    setUpdated(clock())
  }

  const currentData = liveState || data

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-tx">
              Network security overview
            </h1>
            <span className="flex items-center gap-1.5 rounded-full border border-ok/50 bg-ok/10 px-2 py-0.5 text-[10px] font-mono text-ok">
              <Radio size={11} className="animate-pulse" />
              {connectionStatus === 'LIVE' ? 'LIVE TELEMETRY STREAM' : connectionStatus}
            </span>
          </div>
          <p className="text-tx2">
            Autonomous threat detection & self-healing security mesh telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => setShowMesh3D(!showMesh3D)}
            variant={showMesh3D ? 'primary' : ''}
            className="text-xs"
          >
            <Globe size={14} aria-hidden />
            {showMesh3D ? '3D Mesh Active' : 'Enable 3D Mesh'}
          </Button>

          <span className="meta">
            Last updated <b className="text-tx2">{updated}</b>
          </span>

          <Button onClick={refresh} aria-label="Refresh">
            <RefreshCw size={14} aria-hidden />
            Refresh
          </Button>
        </div>
      </div>

      {loading || !currentData ? (
        <div className="grid grid-cols-12 gap-3.5">
          <Skeleton className="col-span-12 h-24" />
          <Skeleton className="col-span-12 h-96 xl:col-span-8" />
          <Skeleton className="col-span-12 h-96 xl:col-span-4" />
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-3.5">
          {/* Summary Metric Cards with 3D Depth & Hover Effects */}
          <SummaryCards summary={currentData.summary} health={currentData.health} />

          {/* NetShadow Sensor Controls */}
          <SensorControls
            onAttackInjected={(ev) => handleRealtimeMessage({ type: 'THREAT_DETECTED', event: ev })}
            onAutoHealed={(action) => handleRealtimeMessage({ type: 'HEALING_COMPLETED', action })}
            sensorStatus={sensorStatus}
          />

          {/* Interactive 3D Cybersecurity Mesh Globe */}
          {showMesh3D && (
            <div className="col-span-12">
              <MeshGlobe3D height={350} />
            </div>
          )}

          {/* Threat Feed & Trends */}
          <div className="col-span-12 flex min-w-0 flex-col gap-3.5 xl:col-span-8">
            <ThreatActivity events={dynamicEvents.length ? dynamicEvents : currentData.events} demo={demo} />
            <ThreatTrend demo={demo} />
          </div>

          {/* Network Health & Threats breakdown */}
          <div className="col-span-12 flex min-w-0 flex-col gap-3.5 xl:col-span-4">
            <ThreatSources sources={currentData.sources} demo={demo} />
            <NetworkHealth health={currentData.health} devices={currentData.summary.devices} demo={demo} />
            <ThreatTypeTrends trends={currentData.trends} demo={demo} />
          </div>

          {/* Intelligence & Self-Healing Pipeline */}
          <div className="col-span-12 xl:col-span-4">
            <DetectionIntelligence info={currentData.intelligence} demo={demo} realtimeNetwork={realtimeNetwork} />
          </div>

          <div className="col-span-12 xl:col-span-8">
            <SelfHealingStatus healing={currentData.healing} demo={demo} />
          </div>
        </div>
      )}
    </>
  )
}
