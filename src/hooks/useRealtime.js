import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

export function useRealtimeTelemetry(onEventReceived) {
  const [connectionStatus, setConnectionStatus] = useState('CONNECTING') // LIVE | CONNECTING | RECONNECTING | OFFLINE
  const [sensorStatus, setSensorStatus] = useState({
    status: 'OFFLINE',
    last_seen_seconds_ago: -1,
    source: 'standby',
    events_count: 0,
  })
  const [lastHeartbeat, setLastHeartbeat] = useState(null)
  const wsRef = useRef(null)
  const reconnectAttemptRef = useRef(0)
  const reconnectTimerRef = useRef(null)

  useEffect(() => {
    // 1. Supabase Realtime Subscription (if Supabase configured in frontend)
    let supabaseChannel = null
    if (supabase) {
      try {
        supabaseChannel = supabase
          .channel('realtime_security_mesh')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'threat_events' },
            (payload) => {
              if (onEventReceived) {
                onEventReceived({ type: 'THREAT_DETECTED', event: payload.new })
              }
            }
          )
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'network_events' },
            (payload) => {
              if (onEventReceived) {
                onEventReceived({ type: 'NETWORK_EVENT', event: payload.new })
              }
            }
          )
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'healing_actions' },
            (payload) => {
              if (onEventReceived) {
                onEventReceived({ type: 'HEALING_COMPLETED', action: payload.new })
              }
            }
          )
          .subscribe()
      } catch (e) {
        // Supabase Realtime channel setup error ignored
      }
    }

    // 2. Resolve Production WebSocket URL
    const getWebSocketUrl = () => {
      // Priority 1: Explicit VITE_WS_URL
      const explicitWs = import.meta.env.VITE_WS_URL
      if (explicitWs) return explicitWs

      // Priority 2: Derived from VITE_API_URL or VITE_API_BASE_URL
      const apiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
      if (apiUrl) {
        return apiUrl
          .replace(/^http:\/\//, 'ws://')
          .replace(/^https:\/\//, 'wss://')
          .replace(/\/$/, '') + '/ws/telemetry'
      }

      // Priority 3: Local Dev vs Production Host
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      if (window.location.port === '5173') {
        return 'ws://localhost:8000/ws/telemetry'
      }
      return `${protocol}//${window.location.host}/ws/telemetry`
    }

    const wsUrl = getWebSocketUrl()

    const connect = () => {
      try {
        setConnectionStatus((prev) => (prev === 'OFFLINE' ? 'RECONNECTING' : 'CONNECTING'))
        const ws = new WebSocket(wsUrl)
        wsRef.current = ws

        ws.onopen = () => {
          setConnectionStatus('LIVE')
          reconnectAttemptRef.current = 0
        }

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data)
            if (data.type === 'TELEMETRY_HEARTBEAT') {
              setLastHeartbeat(data.timestamp)
              if (data.sensor_status) {
                setSensorStatus(data.sensor_status)
              }
            } else if (data.type === 'INITIAL_STATE') {
              if (data.sensor_status) {
                setSensorStatus(data.sensor_status)
              }
            }
            if (onEventReceived) {
              onEventReceived(data)
            }
          } catch (err) {
            // Ping/pong or plain text
          }
        }

        ws.onclose = () => {
          setConnectionStatus('OFFLINE')
          // Exponential backoff reconnect: 1s, 2s, 4s, max 8s
          const delay = Math.min(8000, 1000 * Math.pow(2, reconnectAttemptRef.current))
          reconnectAttemptRef.current += 1
          reconnectTimerRef.current = setTimeout(connect, delay)
        }

        ws.onerror = () => {
          ws.close()
        }
      } catch (err) {
        setConnectionStatus('OFFLINE')
        reconnectTimerRef.current = setTimeout(connect, 3000)
      }
    }

    connect()

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      if (wsRef.current) wsRef.current.close()
      if (supabase && supabaseChannel) {
        supabase.removeChannel(supabaseChannel)
      }
    }
  }, [onEventReceived])

  return {
    connectionStatus, // 'LIVE' | 'CONNECTING' | 'RECONNECTING' | 'OFFLINE'
    sensorStatus,
    lastHeartbeat,
  }
}
