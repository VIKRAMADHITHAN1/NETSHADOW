
import React, { useEffect, useState } from 'react'
import {
  Settings,
  UserRound,
  Lock,
  Save,
  ShieldCheck,
  Server,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

import Card from '../components/ui/Card'
import { useAuth } from '../context/AuthContext'

export default function SettingsPage() {
  const { user, isAdmin, updateProfile } = useAuth()

  const [fullName, setFullName] = useState('')
  const [department, setDepartment] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setFullName(user?.name || user?.full_name || '')
    setDepartment(user?.department || '')
  }, [user])

  const handleSave = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')

    if (!fullName.trim()) {
      setError('Full name cannot be empty.')
      return
    }

    if (newPassword) {
      if (!currentPassword) {
        setError('Enter your current password.')
        return
      }

      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.')
        return
      }

      if (newPassword.length < 8) {
        setError('New password must contain at least 8 characters.')
        return
      }
    }

    const payload = {
      full_name: fullName.trim(),
      department: department.trim(),
    }

    if (newPassword) {
      payload.current_password = currentPassword
      payload.new_password = newPassword
    }

    setSaving(true)

    try {
      const response = await updateProfile(payload)

      if (response?.success) {
        setMessage('Your settings have been updated successfully.')
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        setError(response?.message || 'Unable to update settings.')
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const apiUrl =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    'Not configured'

  const appMode = import.meta.env.VITE_APP_MODE || 'production'

  return (
    <div className="space-y-5 max-w-2xl">

      <div className="flex items-center gap-2">
        <Settings size={18} className="text-amber" />
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      </div>

      <p className="text-mut text-[12px]">
        Manage your account, security and application preferences.
      </p>

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
          <CheckCircle2 size={16} />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">

        <Card className="p-5 space-y-4">

          <div className="flex items-center gap-2">
            <UserRound size={17} className="text-amber" />
            <h2 className="text-sm font-semibold">Profile Information</h2>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-tx outline-none focus:border-amber"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-mut opacity-70 cursor-not-allowed"
            />
            <p className="text-[10px] text-mut mt-1">
              Your registered email address cannot be changed here.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Department
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Your department"
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-tx outline-none focus:border-amber"
            />
          </div>

          <div className="flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs text-mut">Account Role</span>
            <span className="text-xs font-semibold text-amber uppercase">
              {user?.role || 'User'}
            </span>
          </div>

        </Card>

        <Card className="p-5 space-y-4">

          <div className="flex items-center gap-2">
            <Lock size={17} className="text-amber" />
            <h2 className="text-sm font-semibold">Change Password</h2>
          </div>

          <p className="text-[11px] text-mut">
            Leave these fields empty if you do not want to change your password.
          </p>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-tx outline-none focus:border-amber"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              New Password
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-tx outline-none focus:border-amber"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-sm text-tx outline-none focus:border-amber"
            />
          </div>

          <p className="text-[10px] text-mut">
            Password must contain at least 8 characters, including letters and numbers.
          </p>

        </Card>

        <button
          type="submit"
          disabled={saving}
          className="btn btn-pri text-[12px] px-5 disabled:opacity-50"
        >
          {saving ? (
            'Saving...'
          ) : (
            <>
              <Save size={13} />
              Save Changes
            </>
          )}
        </button>

      </form>

      {isAdmin && (
        <Card className="p-5 space-y-4">

          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-amber" />
            <h2 className="text-sm font-semibold">Administrator Configuration</h2>
          </div>

          <p className="text-[11px] text-mut">
            Read-only application configuration. Update environment variables
            and rebuild the frontend to make persistent changes.
          </p>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-mut mb-1.5">
              Backend API URL
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-bg2 p-3">
              <Server size={14} className="text-amber" />
              <span className="text-xs font-mono text-tx break-all">
                {apiUrl}
              </span>
            </div>
          </div>

          <div className="flex justify-between border-t border-line pt-3">
            <span className="text-xs text-mut">Application Mode</span>
            <span className="text-xs text-amber font-semibold uppercase">
              {appMode}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-xs text-mut">Supabase Configuration</span>
            <span className="text-xs text-tx">
              {import.meta.env.VITE_SUPABASE_URL ? 'Configured' : 'Not configured'}
            </span>
          </div>

          <p className="text-[10px] text-mut">
            Public frontend configuration only. Secret credentials must never
            be stored or displayed in the frontend.
          </p>

        </Card>
      )}

    </div>
  )
}
