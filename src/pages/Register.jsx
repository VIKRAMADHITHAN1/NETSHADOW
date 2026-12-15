import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, AlertCircle, Loader2, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'

function PasswordStrength({ password }) {
  const checks = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'Uppercase & lowercase', valid: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'Contains a number', valid: /\d/.test(password) },
    { label: 'Special character (!@#$…)', valid: /[!@#$%^&*(),.?":{}|<>_\-+]/.test(password) },
  ]
  const score = checks.filter((c) => c.valid).length
  const colors = ['bg-bad', 'bg-bad', 'bg-warn', 'bg-ok']
  const labels = ['Weak', 'Weak', 'Moderate', 'Strong', 'Strong']

  if (!password) return null
  return (
    <div className="space-y-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${i < score ? colors[score - 1] : 'bg-line'}`}
          />
        ))}
        <span className={`text-[10.5px] font-semibold ml-1 ${['text-bad', 'text-bad', 'text-warn', 'text-ok', 'text-ok'][score]}`}>
          {labels[score]}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {checks.map(({ label, valid }) => (
          <div key={label} className="flex items-center gap-1 text-[10.5px]">
            {valid ? (
              <CheckCircle2 className="w-3 h-3 text-ok shrink-0" />
            ) : (
              <XCircle className="w-3 h-3 text-mut shrink-0" />
            )}
            <span className={valid ? 'text-tx2' : 'text-mut'}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const validate = () => {
    if (!fullName.trim() || !email.trim() || !password) return 'All required fields must be filled.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.'
    if (password.length < 8) return 'Password must be at least 8 characters.'
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) return 'Password must have uppercase and lowercase letters.'
    if (!/\d/.test(password)) return 'Password must contain at least one number.'
    if (!/[!@#$%^&*(),.?":{}|<>_\-+]/.test(password)) return 'Password must contain at least one special character.'
    if (password !== confirmPassword) return 'Passwords do not match.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setLoading(true)
    try {
      await register({ fullName, email, password, department })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err?.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4 relative overflow-hidden">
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
            <div className="text-[11px] text-mut">Request Operator Access</div>
          </div>
        </div>

        <Card className="p-6 space-y-4">
          <div>
            <h1 className="text-base font-semibold text-tx tracking-tight">Create Account</h1>
            <p className="text-[11.5px] text-mut mt-0.5">Join the NetShadow security operations platform.</p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-bad/40 bg-bad/8 px-3 py-2.5 text-[12px] text-bad">
              <AlertCircle className="mt-0.5 w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Full Name <span className="text-bad">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="John Doe"
                autoComplete="name"
                className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
              />
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Email Address <span className="text-bad">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@domain.io"
                autoComplete="email"
                className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
              />
            </div>

            {/* Department */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Department / Unit <span className="text-mut">(optional)</span>
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Security Operations / NOC / IR Team…"
                className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Password <span className="text-bad">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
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
              <PasswordStrength password={password} />
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">
                Confirm Password <span className="text-bad">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  className={`w-full rounded-lg border bg-bg2 px-3 py-2 pr-10 text-[12.5px] font-mono text-tx outline-none transition focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut ${
                    confirmPassword && password !== confirmPassword
                      ? 'border-bad/60 focus:border-bad'
                      : 'border-line focus:border-amber'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mut hover:text-tx transition-colors"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11px] text-bad flex items-center gap-1">
                  <XCircle className="w-3 h-3" /> Passwords do not match
                </p>
              )}
              {confirmPassword && password === confirmPassword && password.length >= 8 && (
                <p className="text-[11px] text-ok flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Passwords match
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full justify-center py-2 text-[12.5px]"
              disabled={loading}
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Creating Account…</>
              ) : (
                <><ShieldCheck className="w-4 h-4" /> Create Operator Account</>
              )}
            </Button>
          </form>

          <div className="border-t border-line/60 pt-3">
            <p className="text-center text-[11.5px] text-mut">
              Already have access?{' '}
              <Link to="/login" className="text-amber hover:text-amber2 font-medium transition-colors">
                Sign In
              </Link>
            </p>
          </div>
        </Card>

        <p className="text-center text-[10.5px] text-mut">
          Passwords are hashed with PBKDF2-HMAC-SHA256 · Never stored in plaintext
        </p>
      </div>
    </div>
  )
}
