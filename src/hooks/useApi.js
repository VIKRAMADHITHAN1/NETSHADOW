import { useCallback, useEffect, useState } from 'react'
// Calls the backend; on failure falls back to demo data and flags demo=true. Retries on reload().
export function useApi(fetcher, fallback) {
  const [s, set] = useState({ data: null, loading: true, demo: false })
  const load = useCallback(() => {
    set((p) => ({ ...p, loading: true }))
    fetcher().then((data) => set({ data, loading: false, demo: false })).catch(() => set({ data: fallback, loading: false, demo: true }))
  }, [fetcher, fallback])
  useEffect(() => { load() }, [load])
  return { ...s, reload: load }
}
