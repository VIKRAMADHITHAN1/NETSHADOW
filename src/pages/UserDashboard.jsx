import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  User, Mail, Building2, Shield, Clock, LogOut, Settings, ChevronRight,
  Eye, EyeOff, Loader2, CheckCircle2, AlertCircle, Activity, Network,
  ShieldAlert, HeartPulse, BarChart3, Monitor, Flag, Lock, Edit2, Save
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getMeApi } from '../api/auth'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'

function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function getInitials(name) {
  if (!name) return '??'
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const NAV_TILES = [
  { to: '/', label: 'Dashboard', icon: Activity, description: 'Real-time overview' },
  { to: '/network', label: 'Network', icon: Network, description: '3D topology map' },
  { to: '/threats', label: 'Threats', icon: ShieldAlert, description: 'Live threat feed' },
  { to: '/incidents', label: 'Incidents', icon: Flag, description: 'Case management' },
  { to: '/self-healing', label: 'Self-Healing', icon: HeartPulse, description: 'Autonomous response' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, description: 'Security intelligence' },
  { to: '/devices', label: 'Devices', icon: Monitor, description: 'Device inventory' },
]

function ActivityItem({ item }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line/50 last:border-0">
      <div className="w-7 h-7 rounded-full bg-amber/10 border border-amber/20 flex items-center justify-center shrink-0 mt-0.5">
        <Activity className="w-3.5 h-3.5 text-amber" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[12.5px] text-tx font-medium truncate">{item.action?.replace(/_/g, ' ')}</div>
        {item.detail && <div className="text-[11px] text-mut truncate">{item.detail}</div>}
      </div>
      <div className="text-[10.5px] text-mut shrink-0">
        {formatDate(item.created_at)}
      </div>
    </div>
  )
}

export default function UserDashboard() {
  const { user, logout, updateProfile, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [meData, setMeData] = useState(null)
  const [loadingData, setLoadingData] = useState(true)
  const [activeTab, setActiveTab] = useState('overview') // 'overview' | 'activity' | 'settings'

  // Settings state
  const [editName, setEditName] = useState('')
  const [editDept, setEditDept] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileMsg, setProfileMsg] = useState(null)
  const [passwordMsg, setPasswordMsg] = useState(null)

  useEffect(() => {
    if (user) {
      setEditName(user.full_name || '')
      setEditDept(user.department || '')
    }
  }, [user])

  useEffect(() => {
    let mounted = true
    async function fetchMe() {
      try {
        const res = await getMeApi()
        if (mounted) setMeData(res)
      } catch (err) {
        console.warn('Could not fetch user data:', err)
      } finally {
        if (mounted) setLoadingData(false)
      }
    }
    fetchMe()
    return () => { mounted = false }
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const handleSaveProfile = async () => {
    setSavingProfile(true)
    setProfileMsg(null)
    try {
      await updateProfile({ full_name: editName.trim(), department: editDept.trim() })
      setProfileMsg({ type: 'ok', text: 'Profile updated successfully.' })
    } catch (err) {
      setProfileMsg({ type: 'err', text: err?.message || 'Failed to update profile.' })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSavePassword = async () => {
    setPasswordMsg(null)
    if (!currentPassword || !newPassword) {
      setPasswordMsg({ type: 'err', text: 'All password fields are required.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'New passwords do not match.' })
      return
    }
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'err', text: 'New password must be at least 8 characters.' })
      return
    }
    setSavingPassword(true)
    try {
      await updateProfile({ current_password: currentPassword, new_password: newPassword })
      setPasswordMsg({ type: 'ok', text: 'Password changed successfully.' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setPasswordMsg({ type: 'err', text: err?.message || 'Failed to change password.' })
    } finally {
      setSavingPassword(false)
    }
  }

  const roleColors = {
    admin: 'text-amber border-amber/40 bg-amber/10',
    user: 'text-ok border-ok/40 bg-ok/10',
  }

  const statusColors = {
    active: 'text-ok',
    suspended: 'text-bad',
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'activity', label: 'Activity Log' },
    { id: 'settings', label: 'Account Settings' },
  ]

  if (!user) return null

  const recentActivity = meData?.recent_activity || []

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Profile Banner */}
      <Card className="p-5">
        <div className="flex items-start gap-4 flex-wrap">
          {/* Avatar */}
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl border border-amber/40 bg-panel flex items-center justify-center text-xl font-bold text-amber shadow-[0_0_20px_rgba(216,154,61,0.15)]">
              {getInitials(user.full_name)}
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-ok border-2 border-bg" title="Account active" />
          </div>

          {/* Identity */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-tx tracking-tight truncate">{user.full_name}</h1>
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider rounded-full border px-2 py-0.5 ${roleColors[user.role] || roleColors.user}`}>
                <Shield className="w-3 h-3" />
                {user.role === 'admin' ? 'Administrator' : 'Analyst'}
              </span>
            </div>
            <div className="text-[12px] text-mut mt-0.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {user.email}
            </div>
            {user.department && (
              <div className="text-[12px] text-mut mt-0.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> {user.department}
              </div>
            )}
            <div className="text-[12px] text-mut mt-0.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Clearance: <span className="text-amber font-mono font-semibold">{user.clearance || 'L1 Analyst'}</span>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="flex flex-col gap-2 text-right shrink-0">
            <div className="text-[11px]">
              <span className="text-mut">Status: </span>
              <span className={`font-semibold uppercase ${statusColors[user.status] || 'text-tx'}`}>
                {user.status}
              </span>
            </div>
            <div className="text-[11px] text-mut">
              <Clock className="inline w-3 h-3 mr-0.5" />
              Last login: {formatDate(user.last_login)}
            </div>
            <div className="text-[11px] text-mut">
              Member since {formatDate(user.created_at)}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 flex-wrap">
          {user.role === 'admin' && (
            <Link to="/admin">
              <Button variant="primary" className="text-[11.5px] gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Admin Console
              </Button>
            </Link>
          )}
          <Button
            variant="danger"
            className="text-[11.5px] gap-1.5"
            onClick={handleLogout}
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-panel border border-line">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-1.5 rounded-lg text-[12px] font-medium transition-all duration-150 ${
              activeTab === tab.id
                ? 'bg-amber text-[#1a1207] shadow-sm font-semibold'
                : 'text-tx2 hover:text-tx hover:bg-hover'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Quick Nav Tiles */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-mut mb-3">Security Console Access</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NAV_TILES.map((tile) => (
                <Link key={tile.to} to={tile.to}>
                  <Card className="p-3.5 group cursor-pointer hover:border-amber/40 transition-all">
                    <tile.icon className="w-5 h-5 text-amber mb-1.5 transition-transform group-hover:scale-110" />
                    <div className="text-[12.5px] font-semibold text-tx">{tile.label}</div>
                    <div className="text-[11px] text-mut">{tile.description}</div>
                    <ChevronRight className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-mut opacity-0 group-hover:opacity-100 transition-opacity" />
                  </Card>
                </Link>
              ))}
            </div>
          </div>

          {/* Account Details */}
          <Card className="p-5 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-mut">Account Details</h2>
            {[
              { label: 'User ID', value: user.id, mono: true },
              { label: 'Full Name', value: user.full_name },
              { label: 'Email', value: user.email },
              { label: 'Department', value: user.department || '—' },
              { label: 'Role', value: user.role },
              { label: 'Clearance Level', value: user.clearance || 'L1 Analyst' },
              { label: 'Account Status', value: user.status },
              { label: 'Registered', value: formatDate(user.created_at) },
              { label: 'Last Login', value: formatDate(user.last_login) },
            ].map(({ label, value, mono }) => (
              <div key={label} className="flex items-start justify-between gap-4 py-1.5 border-b border-line/50 last:border-0">
                <span className="text-[11.5px] text-mut shrink-0 w-32">{label}</span>
                <span className={`text-[12px] text-tx text-right ${mono ? 'font-mono text-[10.5px]' : ''}`}>{value}</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* Activity Log Tab */}
      {activeTab === 'activity' && (
        <Card className="p-5 space-y-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-mut">Recent Activity</h2>
          {loadingData ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-mut" />
            </div>
          ) : recentActivity.length === 0 ? (
            <p className="text-[12px] text-mut py-4 text-center">No activity recorded yet.</p>
          ) : (
            <div>
              {recentActivity.map((item, i) => (
                <ActivityItem key={item.id || i} item={item} />
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          {/* Profile Settings */}
          <Card className="p-5 space-y-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-mut flex items-center gap-2">
              <Edit2 className="w-3.5 h-3.5" /> Profile Information
            </h2>

            {profileMsg && (
              <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                profileMsg.type === 'ok'
                  ? 'border-ok/40 bg-ok/8 text-ok'
                  : 'border-bad/40 bg-bad/8 text-bad'
              }`}>
                {profileMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                {profileMsg.text}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">Full Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">Department / Unit</label>
                <input
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  placeholder="Security Operations…"
                  className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
                />
              </div>
              <Button
                variant="primary"
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="gap-2"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </Button>
            </div>
          </Card>

          {/* Change Password */}
          <Card className="p-5 space-y-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-mut flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" /> Change Password
            </h2>

            {passwordMsg && (
              <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                passwordMsg.type === 'ok'
                  ? 'border-ok/40 bg-ok/8 text-ok'
                  : 'border-bad/40 bg-bad/8 text-bad'
              }`}>
                {passwordMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                {passwordMsg.text}
              </div>
            )}

            {[
              { label: 'Current Password', value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggle: () => setShowCurrent(v => !v) },
              { label: 'New Password', value: newPassword, setter: setNewPassword, show: showNew, toggle: () => setShowNew(v => !v) },
              { label: 'Confirm New Password', value: confirmPassword, setter: setConfirmPassword, show: showNew, toggle: () => setShowNew(v => !v) },
            ].map(({ label, value, setter, show, toggle }) => (
              <div key={label} className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-mut">{label}</label>
                <div className="relative">
                  <input
                    type={show ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-lg border border-line bg-bg2 px-3 py-2 pr-10 text-[12.5px] font-mono text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
                  />
                  <button
                    type="button"
                    onClick={toggle}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mut hover:text-tx transition-colors"
                  >
                    {show ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            ))}

            <Button
              variant="primary"
              onClick={handleSavePassword}
              disabled={savingPassword}
              className="gap-2"
            >
              {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
              Update Password
            </Button>
          </Card>
        </div>
      )}
    </div>
  )
}
