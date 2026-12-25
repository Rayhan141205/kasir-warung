import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ApiError, apiFetch } from '@/lib/api'

export interface AuthUser {
  id: number
  username: string
  role: 'owner' | 'kasir'
}

interface AuthContextValue {
  user: AuthUser | null
  needsSetup: boolean
  loading: boolean
  refreshAuth: () => Promise<void>
  setupOwner: (payload: { username: string; password: string; email?: string }) => Promise<string>
  login: (payload: { username: string; password: string }) => Promise<void>
  recoverOwner: (payload: {
    username: string
    recoveryCode: string
    newPassword: string
  }) => Promise<string>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [needsSetup, setNeedsSetup] = useState(false)
  const [loading, setLoading] = useState(true)

  const refreshAuth = useCallback(async () => {
    setLoading(true)
    try {
      const status = await apiFetch<{ needsSetup: boolean }>('/api/auth/status')
      setNeedsSetup(status.needsSetup)

      if (status.needsSetup) {
        setUser(null)
        return
      }

      const me = await apiFetch<{ user: AuthUser }>('/api/auth/me')
      setUser(me.user)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser(null)
      } else {
        setUser(null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAuth()
  }, [refreshAuth])

  const setupOwner = useCallback(
    async (payload: { username: string; password: string; email?: string }) => {
      const res = await apiFetch<{ user: AuthUser; recoveryCode: string }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setNeedsSetup(false)
      setUser(res.user)
      return res.recoveryCode
    },
    []
  )

  const login = useCallback(async (payload: { username: string; password: string }) => {
    const res = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    setNeedsSetup(false)
    setUser(res.user)
  }, [])

  const recoverOwner = useCallback(
    async (payload: { username: string; recoveryCode: string; newPassword: string }) => {
      const res = await apiFetch<{ ok: boolean; newRecoveryCode: string }>(
        '/api/auth/recover-owner',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      )
      setUser(null)
      return res.newRecoveryCode
    },
    []
  )

  const logout = useCallback(async () => {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        needsSetup,
        loading,
        refreshAuth,
        setupOwner,
        login,
        recoverOwner,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider.')
  return ctx
}