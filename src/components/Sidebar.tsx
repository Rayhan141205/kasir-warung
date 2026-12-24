import React, { useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  ShoppingCart,
  Package,
  BookOpen,
  BarChart3,
  LogOut,
  Store,
  X,
} from 'lucide-react'

interface SidebarProps {
  children?: React.ReactNode
  isOpen?: boolean
  onClose?: () => void
}

const navItems = [
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart },
  { to: '/barang', label: 'Barang', icon: Package },
  { to: '/kasbon', label: 'Kasbon', icon: BookOpen },
  { to: '/laporan', label: 'Laporan', icon: BarChart3 },
]

export const Sidebar: React.FC<SidebarProps> = ({
  children,
  isOpen = false,
  onClose,
}) => {
  const navigate = useNavigate()

  useEffect(() => {
    if (!isOpen || !onClose) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const handleLinkClick = () => {
    if (onClose) onClose()
  }

  const handleLogout = () => {
    if (onClose) onClose()
    navigate('/login')
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#2C221B]/50 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          'fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-border bg-[#FFFDF9] shadow-2xl transition-transform duration-200 ease-in-out',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
        aria-label="Navigasi utama"
        aria-hidden={!isOpen}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#3A281C] bg-[#4A3426] px-4 text-[#FFFDF9]">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[#EDE0CE]" aria-hidden="true" />
            <span className="text-base font-semibold">Kasir Warung</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#FFFDF9] hover:bg-[#3A281C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C7A3]"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={handleLinkClick}
              className={({ isActive }) =>
                [
                  'flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-primary font-medium text-primary-foreground'
                    : 'text-foreground hover:bg-muted',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}

          {children}
        </nav>

        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
