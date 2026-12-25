import React from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { StoreProvider } from '@/context/StoreContext'
import { LoginPage } from '@/pages/LoginPage'
import { KasirPage } from '@/pages/KasirPage'
import { BarangPage } from '@/pages/BarangPage'
import { KasbonPage } from '@/pages/KasbonPage'
import { LaporanPage } from '@/pages/LaporanPage'

const ProtectedRoute: React.FC<{
  children: React.ReactNode
  ownerOnly?: boolean
}> = ({ children, ownerOnly = false }) => {
  const { user, needsSetup, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Memeriksa sesi...
      </div>
    )
  }

  if (needsSetup || !user) {
    return <Navigate to="/login" replace />
  }

  if (ownerOnly && user.role !== 'owner') {
    return <Navigate to="/kasir" replace />
  }

  return <>{children}</>
}

const router = createBrowserRouter([
  { path: '/', element: <LoginPage /> },
  { path: '/login', element: <LoginPage /> },
  {
    path: '/kasir',
    element: (
      <ProtectedRoute>
        <KasirPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/barang',
    element: (
      <ProtectedRoute ownerOnly>
        <BarangPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/kasbon',
    element: (
      <ProtectedRoute>
        <KasbonPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/laporan',
    element: (
      <ProtectedRoute ownerOnly>
        <LaporanPage />
      </ProtectedRoute>
    ),
  },
  { path: '*', element: <Navigate to="/login" replace /> },
])

const App = () => {
  return (
    <AuthProvider>
      <StoreProvider>
        <RouterProvider router={router} />
      </StoreProvider>
    </AuthProvider>
  )
}

export default App