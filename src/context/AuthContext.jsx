import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { loginApi, registerApi, getMeApi, updateProfileApi, logoutApi } from '../api/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => {
    return localStorage.getItem('netshadow_token') || sessionStorage.getItem('netshadow_token') || null
  })
  const [loading, setLoading] = useState(true)

  // Verify stored token on initial load
  useEffect(() => {
    let isMounted = true

    async function initializeAuth() {
      const storedToken = localStorage.getItem('netshadow_token') || sessionStorage.getItem('netshadow_token')
      if (!storedToken) {
        if (isMounted) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const response = await getMeApi()
        if (isMounted && response.user) {
          setUser(response.user)
          setToken(storedToken)
        }
      } catch (err) {
        // Token expired, corrupted, or user suspended
        console.warn('Authentication initialization error, clearing credentials:', err.message)
        localStorage.removeItem('netshadow_token')
        sessionStorage.removeItem('netshadow_token')
        if (isMounted) {
          setUser(null)
          setToken(null)
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    initializeAuth()

    return () => {
      isMounted = false
    }
  }, [])

  const login = useCallback(async ({ email, password, remember = false }) => {
  const res = await loginApi({ email, password, remember })
  if (res.access_token && res.user) {
    if (remember) {
      localStorage.setItem('netshadow_token', res.access_token)
      sessionStorage.removeItem('netshadow_token')
    } else {
      sessionStorage.setItem('netshadow_token', res.access_token)
      localStorage.removeItem('netshadow_token')
    }
    setToken(res.access_token)
    setUser(res.user)
    return res.user
  }
  throw new Error('Invalid authentication response from security gateway.')
}, [])

  const register = useCallback(async ({ fullName, email, password, department }) => {
    const res = await registerApi({ fullName, email, password, department })
    if (res.access_token && res.user) {
      // Auto-authenticate on successful registration
      localStorage.setItem('netshadow_token', res.access_token)
      setToken(res.access_token)
      setUser(res.user)
      return res.user
    }
    return res
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutApi()
    } catch (_) {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('netshadow_token')
      sessionStorage.removeItem('netshadow_token')
      setToken(null)
      setUser(null)
    }
  }, [])

  const updateProfile = useCallback(async (data) => {
    const res = await updateProfileApi(data)
    if (res.user) {
      setUser((prev) => ({ ...prev, ...res.user }))
    }
    return res
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const res = await getMeApi()
      if (res.user) {
        setUser(res.user)
        return res
      }
    } catch (err) {
      console.error('Failed to refresh user:', err)
    }
    return null
  }, [])

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
    updateProfile,
    refreshUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
