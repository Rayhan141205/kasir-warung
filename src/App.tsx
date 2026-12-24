import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { StoreProvider } from '@/context/StoreContext'
import { LoginPage } from '@/pages/LoginPage'
import { KasirPage } from '@/pages/KasirPage'
import { BarangPage } from '@/pages/BarangPage'
import { KasbonPage } from '@/pages/KasbonPage'
import { LaporanPage } from '@/pages/LaporanPage'

const router = createBrowserRouter([
  { path: '/', element: <LoginPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/kasir', element: <KasirPage /> },
  { path: '/barang', element: <BarangPage /> },
  { path: '/kasbon', element: <KasbonPage /> },
  { path: '/laporan', element: <LaporanPage /> },
])

const App = () => {
  return (
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  )
}

export default App
