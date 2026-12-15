import React, { useState } from 'react'
import { Settings, Save, Eye, EyeOff, CheckCircle2 } from 'lucide-react'
import Card from '../components/ui/Card'

export default function SettingsPage() {
  const [apiUrl, setApiUrl] = useState(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000')
  const [supabaseUrl, setSupabaseUrl] = useState(import.meta.env.VITE_SUPABASE_URL || '')
  const [supabaseKey, setSupabaseKey] = useState(import.meta.env.VITE_SUPABASE_ANON_KEY || '')
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center gap-2 mb-0.5">
        <Settings size={18} className="text-amber" />
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      </div>
      <p className="text-mut text-[12px]">Runtime configuration. For persistent changes, update environment variables and rebuild.</p>

      <Card className="p-5 space-y-5">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut mb-1.5">Backend API URL</label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none focus:border-amber"
          />
          <p className="text-[10.5px] text-mut mt-1">Set <code className="text-amber">VITE_API_BASE_URL</code> in <code className="text-amber">.env</code> for persistence.</p>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut mb-1.5">Supabase Project URL</label>
          <input
            type="text"
            value={supabaseUrl}
            onChange={(e) => setSupabaseUrl(e.target.value)}
            placeholder="https://your-project.supabase.co"
            className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none focus:border-amber placeholder:text-mut"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut mb-1.5">Supabase Anon Key</label>
          <div className="flex gap-2">
            <input
              type={showKey ? 'text' : 'password'}
              value={supabaseKey}
              onChange={(e) => setSupabaseKey(e.target.value)}
              placeholder="eyJhbGci…"
              className="flex-1 rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none focus:border-amber placeholder:text-mut"
            />
            <button onClick={() => setShowKey((p) => !p)} className="btn text-xs px-2.5">
              {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
            </button>
          </div>
        </div>

        <button onClick={handleSave} className="btn btn-pri text-[12px] px-5">
          {saved ? <CheckCircle2 size={13} /> : <Save size={13} />}
          {saved ? 'Saved!' : 'Save Settings'}
        </button>
      </Card>

      <Card className="p-5">
        <p className="text-[12px] font-semibold text-tx mb-3">Environment Variables Reference</p>
        <div className="space-y-2 font-mono text-[11px]">
          {[
            ['VITE_API_BASE_URL', 'Backend FastAPI URL'],
            ['VITE_WS_URL', 'WebSocket URL (auto-derived if blank)'],
            ['VITE_SUPABASE_URL', 'Supabase project URL'],
            ['VITE_SUPABASE_ANON_KEY', 'Supabase anon (public) key'],
            ['VITE_APP_MODE', 'production | development | demo'],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <span className="text-amber w-52 shrink-0">{k}</span>
              <span className="text-mut">{v}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
