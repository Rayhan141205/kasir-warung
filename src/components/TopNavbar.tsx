import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Menu,
  X,
  Store,
  ShoppingCart,
  Package,
  BookOpen,
  BarChart3,
  LogOut,
} from 'lucide-react'

interface TopNavbarProps {
  title: string
  children?: React.ReactNode
  onMenuClick?: () => void
  isMenuOpen?: boolean
}

const quickLinks = [
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart },
  { to: '/barang', label: 'Barang', icon: Package },
  { to: '/kasbon', label: 'Kasbon', icon: BookOpen },
  { to: '/laporan', label: 'Laporan', icon: BarChart3 },
]

export const TopNavbar: React.FC<TopNavbarProps> = ({
  title,
  children,
  onMenuClick,
  isMenuOpen = false,
}) => {
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between border-b border-[#3A281C] bg-[#4A3426] px-3 text-[#FFFDF9] shadow-sm md:px-5">
      <div className="flex min-w-0 items-center gap-2">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#FFFDF9] transition-colors hover:bg-[#3A281C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C7A3]"
            aria-label={isMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        )}

        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFFDF9]/15">
            <Store className="h-4 w-4 text-[#FFFDF9]" aria-hidden="true" />
          </div>
          <span className="truncate text-base font-semibold tracking-tight text-[#FFFDF9]">
            Kasir Warung
          </span>
          {title && title !== 'Kasir Warung' && (
            <>
              <span className="hidden text-[#D6C2AA] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden truncate text-sm font-medium text-[#EDE0CE] sm:inline">
                {title}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {children}

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi cepat">
          {quickLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={({ isActive }) =>
                [
                  'inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C7A3]',
                  isActive
                    ? 'bg-[#FFFDF9] text-[#4A3426]'
                    : 'text-[#EDE0CE] hover:bg-[#3A281C] hover:text-[#FFFDF9]',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{label}</span>
            </NavLink>
          ))}

          <div className="mx-1 h-6 w-px bg-[#FFFDF9]/20" aria-hidden="true" />

          <button
            type="button"
            onClick={() => navigate('/login')}
            title="Keluar"
            aria-label="Keluar"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#EDE0CE] transition-colors hover:bg-[#3A281C] hover:text-[#FFFDF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C7A3]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </header>
  )
}

export default TopNavbar
