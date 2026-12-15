import { useEffect, useState } from 'react'
import { livePool } from '../data/mock'
// Demo mode simulates arriving events. Live mode will use useRealtime (Stage 7).
export function useLiveEvents(initial, demo) {
  const [events, set] = useState(initial || [])
  useEffect(() => { set(initial || []) }, [initial])
  useEffect(() => {
    if (!demo) return
    const id = setInterval(() => {
      const p = livePool[Math.floor(Math.random() * livePool.length)], time = new Date().toTimeString().slice(0, 8)
      set((e) => [{ ...p, id: `${time}-${p.source}-${Math.random()}`, time }, ...e].slice(0, 12))
    }, 7000)
    return () => clearInterval(id)
  }, [demo])
  return events
}
