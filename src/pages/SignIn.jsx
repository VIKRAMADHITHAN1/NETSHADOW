import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'

export default function SignIn() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email || !password) {
      setError('All fields are required.')
      return
    }
    setLoading(true)
    try {
      const user = await login({ email, password, remember: rememberMe })
      navigate(from, { replace: true })
    } catch (err) {
      setError(err?.message || 'Authentication failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 60% 40% at 50% 0%, rgba(216,154,61,0.15) 0%, transparent 70%)',
        }}
      />

      <div className="w-full max-w-sm space-y-5">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2 pb-2">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl border border-amber/40 bg-panel flex items-center justify-center shadow-[0_0_30px_rgba(216,154,61,0.2)]">
              <svg width="28" height="28" viewBox="0 0 30 30" fill="none" aria-hidden>
                <path d="M9 21V9l12 12V9" stroke="#D89A3D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div aria-hidden className="absolute -inset-2 -z-10 rounded-2xl bg-amber/10 blur-md" />
          </div>
          <div className="text-center">
            <div className="text-sm font-bold tracking-[0.25em] text-tx uppercase">NetShadow</div>
            <div className="text-[11px] text-mut">Self-Healing Security Mesh</div>
          </div>
        </div>

        <Card className="p-6 space-y-5">
          <div>
            <h1 className="text-base font-semibold text-tx tracking-tight">Secure Authentication</h1>
            <p className="text-[11.5px] text-mut mt-0.5">Sign in to access your security console.</p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-bad/40 bg-bad/8 px-3 py-2.5 text-[12px] text-bad">
              <AlertCircle className="mt-0.5 w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Email */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@netshadow.io"
                autoComplete="email"
                className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                  Password
                </label>
                <button
                  type="button"
                  className="text-[11px] text-amber hover:text-amber2 transition-colors"
                  onClick={() => setError('Password reset is handled by your administrator.')}
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 pr-10 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mut hover:text-tx transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-amber w-3.5 h-3.5 rounded"
              />
              <span className="text-[12px] text-tx2">Remember this device for 14 days</span>
            </label>

            <Button
              type="submit"
              variant="primary"
              className="w-full justify-center py-2 text-[12.5px]"
              disabled={loading}
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Authenticating…</>
              ) : (
                <><ShieldCheck className="w-4 h-4" /> Sign In to Console</>
              )}
            </Button>
          </form>

          <div className="border-t border-line/60 pt-4 space-y-3">
           
            <p className="text-center text-[11.5px] text-mut">
              New operator?{' '}
              <Link to="/register" className="text-amber hover:text-amber2 font-medium transition-colors">
                Request Access
              </Link>
            </p>
          </div>
        </Card>

        <p className="text-center text-[10.5px] text-mut">
          NetShadow v2.0 · Zero-Trust Architecture · End-to-End Encrypted
        </p>
      </div>
    </div>
  )
}
