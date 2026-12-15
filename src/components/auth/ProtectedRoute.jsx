import React from 'react'
import { Navigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import Card from '../ui/Card'
import Button from '../ui/Button'
import { ShieldAlert, Lock, ArrowLeft, Loader2 } from 'lucide-react'

export function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, isAuthenticated, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-6 text-tx">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <div className="text-sm font-mono tracking-widest text-tx-dim uppercase">
            Verifying Cryptographic Credentials...
          </div>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6">
        <Card className="max-w-lg w-full p-8 border-red-500/30 bg-surface/90 backdrop-blur text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
            <ShieldAlert className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-400 font-semibold tracking-wider uppercase">
              <Lock className="w-3.5 h-3.5" /> Clearance Level 5 Required
            </div>
            <h2 className="text-xl font-bold text-tx">Access Denied: Restricted Zone</h2>
            <p className="text-sm text-tx-dim leading-relaxed">
              Your current account clearance (<span className="text-primary font-mono">{user?.clearance || 'Level 1 Analyst'}</span>)
              does not have administrative authority to access the NetShadow Governance Console.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full gap-2">
                <ArrowLeft className="w-4 h-4" />
                Return to Dashboard
              </Button>
            </Link>
            <Link to="/user-dashboard" className="w-full sm:w-auto">
              <Button variant="primary" className="w-full">
                View My Profile
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return children
}
