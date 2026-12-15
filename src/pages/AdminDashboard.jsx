import React, { useState, useEffect, useCallback } from 'react'
import {
  Users, UserCheck, UserX, UserPlus, Shield, ShieldOff, Search,
  Loader2, AlertCircle, CheckCircle2, Activity, Server, Database,
  RefreshCw, ChevronUp, ChevronDown, Mail, Calendar, Clock, LayoutGrid
} from 'lucide-react'
import {
  getAdminStatsApi, getAdminUsersApi, getAdminActivityApi,
  updateUserStatusApi, updateUserRoleApi
} from '../api/auth'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'

function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function getInitials(name) {
  if (!name) return '??'
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

function StatCard({ icon: Icon, label, value, sub, colorClass = 'text-amber' }) {
  return (
    <Card className="p-4 space-y-1">
      <div className={`flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-mut`}>
        <Icon className={`w-4 h-4 ${colorClass}`} />
        {label}
      </div>
      <div className={`text-3xl font-bold font-mono ${colorClass}`}>{value ?? '—'}</div>
      {sub && <div className="text-[11px] text-mut">{sub}</div>}
    </Card>
  )
}

function ActivityFeedItem({ item }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line/50 last:border-0">
      <div className="w-7 h-7 rounded-full bg-amber/10 border border-amber/20 flex items-center justify-center shrink-0 text-[10px] font-bold text-amber mt-0.5">
        {getInitials(item.user_name || '??')}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[12.5px] text-tx font-medium truncate">
          <span className="text-tx2">{item.user_name || 'Unknown'}</span>
          {' · '}
          <span>{item.action?.replace(/_/g, ' ')}</span>
        </div>
        {item.detail && <div className="text-[11px] text-mut truncate">{item.detail}</div>}
      </div>
      <div className="text-[10.5px] text-mut shrink-0 whitespace-nowrap">{formatDate(item.created_at)}</div>
    </div>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()

  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [activity, setActivity] = useState([])
  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [loadingActivity, setLoadingActivity] = useState(true)

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [pendingAction, setPendingAction] = useState(null) // userId:action

  const fetchStats = useCallback(async () => {
    try {
      setLoadingStats(true)
      const res = await getAdminStatsApi()
      setStats(res)
    } catch (err) {
      console.error('Stats error:', err)
    } finally {
      setLoadingStats(false)
    }
  }, [])

  const fetchUsers = useCallback(async () => {
    try {
      setLoadingUsers(true)
      const res = await getAdminUsersApi({ search, role: roleFilter, status: statusFilter })
      setUsers(res.users || [])
    } catch (err) {
      console.error('Users error:', err)
    } finally {
      setLoadingUsers(false)
    }
  }, [search, roleFilter, statusFilter])

  const fetchActivity = useCallback(async () => {
    try {
      setLoadingActivity(true)
      const res = await getAdminActivityApi(50)
      setActivity(res.activity || [])
    } catch (err) {
      console.error('Activity error:', err)
    } finally {
      setLoadingActivity(false)
    }
  }, [])

  useEffect(() => { fetchStats() }, [fetchStats])
  useEffect(() => { fetchActivity() }, [fetchActivity])

  // Debounced user search
  useEffect(() => {
    const timer = setTimeout(() => { fetchUsers() }, 350)
    return () => clearTimeout(timer)
  }, [fetchUsers])

  const handleToggleStatus = async (targetUser) => {
    const newStatus = targetUser.status === 'active' ? 'suspended' : 'active'
    const key = `${targetUser.id}:status`
    if (pendingAction === key) return
    setActionError('')
    setActionSuccess('')
    setPendingAction(key)
    try {
      await updateUserStatusApi(targetUser.id, newStatus)
      setActionSuccess(`${targetUser.full_name} ${newStatus === 'active' ? 'activated' : 'suspended'} successfully.`)
      fetchUsers()
      fetchStats()
    } catch (err) {
      setActionError(err?.message || 'Failed to update status.')
    } finally {
      setPendingAction(null)
    }
  }

  const handleToggleRole = async (targetUser) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin'
    const key = `${targetUser.id}:role`
    if (pendingAction === key) return
    setActionError('')
    setActionSuccess('')
    setPendingAction(key)
    try {
      await updateUserRoleApi(targetUser.id, newRole)
      setActionSuccess(`${targetUser.full_name} ${newRole === 'admin' ? 'promoted to Admin' : 'demoted to User'}.`)
      fetchUsers()
    } catch (err) {
      setActionError(err?.message || 'Failed to update role.')
    } finally {
      setPendingAction(null)
    }
  }

  const filterTabs = [
    { label: 'All', value: '' },
    { label: 'Active', value: 'active' },
    { label: 'Suspended', value: 'suspended' },
  ]

  const roleTabs = [
    { label: 'All Roles', value: '' },
    { label: 'Admin', value: 'admin' },
    { label: 'User', value: 'user' },
  ]

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <Shield className="w-5 h-5 text-amber" />
            <h1 className="text-xl font-bold text-tx tracking-tight">Admin Governance Console</h1>
          </div>
          <p className="text-[12px] text-mut">
            Logged in as <span className="text-amber font-mono font-semibold">{user?.email}</span> · Administrator
          </p>
        </div>
        <Button variant="outline" onClick={() => { fetchStats(); fetchUsers(); fetchActivity() }} className="gap-2 text-[12px]">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      {/* Action Feedback */}
      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-bad/40 bg-bad/8 px-3 py-2.5 text-[12px] text-bad">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-ok/40 bg-ok/8 px-3 py-2.5 text-[12px] text-ok">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {actionSuccess}
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={Users}
          label="Total Users"
          value={loadingStats ? '…' : stats?.total_users}
          sub="Registered accounts"
          colorClass="text-amber"
        />
        <StatCard
          icon={UserCheck}
          label="Active"
          value={loadingStats ? '…' : stats?.active_users}
          sub="Authorized accounts"
          colorClass="text-ok"
        />
        <StatCard
          icon={UserX}
          label="Suspended"
          value={loadingStats ? '…' : stats?.suspended_users}
          sub="Deactivated accounts"
          colorClass="text-bad"
        />
        <StatCard
          icon={UserPlus}
          label="New (24h)"
          value={loadingStats ? '…' : stats?.new_registrations_24h}
          sub={`${stats?.new_registrations_7d ?? '…'} this week`}
          colorClass="text-amber2"
        />
      </div>

      {/* Threat Context from stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3 text-center">
            <div className="text-[11px] text-mut uppercase tracking-widest mb-1">Active Threats</div>
            <div className="text-2xl font-bold font-mono text-bad">{stats.live_threats ?? 0}</div>
          </Card>
          <Card className="p-3 text-center">
            <div className="text-[11px] text-mut uppercase tracking-widest mb-1">Events Today</div>
            <div className="text-2xl font-bold font-mono text-amber">{stats.events_today ?? 0}</div>
          </Card>
          <Card className="p-3 text-center">
            <div className="text-[11px] text-mut uppercase tracking-widest mb-1">Devices Online</div>
            <div className="text-2xl font-bold font-mono text-ok">{stats.devices_online ?? 0}</div>
          </Card>
        </div>
      )}

      {/* User Management */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2 flex-wrap justify-between">
          <h2 className="text-[12px] font-semibold uppercase tracking-widest text-mut flex items-center gap-2">
            <Users className="w-4 h-4 text-amber" /> User Management
          </h2>
          <span className="text-[11px] text-mut font-mono">{users.length} result{users.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-mut" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full rounded-lg border border-line bg-bg2 pl-9 pr-3 py-2 text-[12.5px] text-tx outline-none transition focus:border-amber focus:shadow-[0_0_10px_rgba(216,154,61,0.15)] placeholder:text-mut"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          <div className="flex gap-1 p-0.5 rounded-lg bg-panel border border-line">
            {filterTabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1 rounded-md text-[11.5px] font-medium transition-all ${
                  statusFilter === tab.value
                    ? 'bg-amber text-[#1a1207] font-semibold'
                    : 'text-tx2 hover:text-tx'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1 p-0.5 rounded-lg bg-panel border border-line">
            {roleTabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setRoleFilter(tab.value)}
                className={`px-3 py-1 rounded-md text-[11.5px] font-medium transition-all ${
                  roleFilter === tab.value
                    ? 'bg-amber text-[#1a1207] font-semibold'
                    : 'text-tx2 hover:text-tx'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Users Table */}
        {loadingUsers ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-mut" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-[12px] text-mut py-6 text-center">No users found matching the current filters.</p>
        ) : (
          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-panel/60 px-4 py-3 hover:border-amber/30 transition-all"
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-amber/10 border border-amber/20 flex items-center justify-center text-[11px] font-bold text-amber shrink-0">
                  {getInitials(u.full_name)}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[13px] font-semibold text-tx truncate">{u.full_name}</span>
                    <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full border ${
                      u.role === 'admin'
                        ? 'text-amber border-amber/40 bg-amber/10'
                        : 'text-tx2 border-line bg-panel'
                    }`}>
                      {u.role}
                    </span>
                    <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full border ${
                      u.status === 'active'
                        ? 'text-ok border-ok/40 bg-ok/10'
                        : 'text-bad border-bad/40 bg-bad/10'
                    }`}>
                      {u.status}
                    </span>
                    {u.id === user?.id && (
                      <span className="text-[10px] text-mut border border-line rounded-full px-1.5 py-0.5">you</span>
                    )}
                  </div>
                  <div className="text-[11px] text-mut flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{u.email}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{formatDate(u.created_at)}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatDate(u.last_login)}</span>
                  </div>
                </div>

                {/* Actions */}
                {u.id !== user?.id && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => handleToggleStatus(u)}
                      disabled={pendingAction === `${u.id}:status`}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition-all disabled:opacity-50 ${
                        u.status === 'active'
                          ? 'border-bad/40 text-bad hover:bg-bad/10'
                          : 'border-ok/40 text-ok hover:bg-ok/10'
                      }`}
                    >
                      {pendingAction === `${u.id}:status` ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : u.status === 'active' ? (
                        'Suspend'
                      ) : (
                        'Activate'
                      )}
                    </button>
                    <button
                      onClick={() => handleToggleRole(u)}
                      disabled={pendingAction === `${u.id}:role`}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition-all disabled:opacity-50 ${
                        u.role === 'admin'
                          ? 'border-warn/40 text-warn hover:bg-warn/10'
                          : 'border-amber/40 text-amber hover:bg-amber/10'
                      }`}
                    >
                      {pendingAction === `${u.id}:role` ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : u.role === 'admin' ? (
                        'Demote'
                      ) : (
                        'Make Admin'
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Platform Activity */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2 justify-between">
          <h2 className="text-[12px] font-semibold uppercase tracking-widest text-mut flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber" /> Platform Audit Stream
          </h2>
          <button onClick={fetchActivity} className="text-[11px] text-mut hover:text-tx transition-colors flex items-center gap-1">
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
        {loadingActivity ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-mut" />
          </div>
        ) : activity.length === 0 ? (
          <p className="text-[12px] text-mut text-center py-4">No platform activity recorded yet.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto pr-1">
            {activity.map((item, i) => (
              <ActivityFeedItem key={item.id || i} item={item} />
            ))}
          </div>
        )}
      </Card>

      {/* System Status */}
      <Card className="p-5 space-y-3">
        <h2 className="text-[12px] font-semibold uppercase tracking-widest text-mut flex items-center gap-2">
          <Server className="w-4 h-4 text-amber" /> System Status
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: 'Auth Engine', status: 'Operational', icon: Shield },
            { label: 'User Database', status: 'SQLite WAL', icon: Database },
            { label: 'Sensor Gateway', status: stats ? 'Live' : 'Connecting', icon: Activity },
          ].map(({ label, status, icon: Icon }) => (
            <div key={label} className="flex items-center gap-2.5 rounded-lg border border-line bg-panel px-3 py-2.5">
              <Icon className="w-4 h-4 text-amber shrink-0" />
              <div>
                <div className="text-[12px] text-tx font-medium">{label}</div>
                <div className="text-[11px] text-ok">{status}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
