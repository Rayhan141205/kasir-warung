import React from 'react';
import { Menu, X, Store } from 'lucide-react';

interface TopNavbarProps {
  title: string;
  children?: React.ReactNode;
  onMenuClick?: () => void;
  isMenuOpen?: boolean;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  title,
  children,
  onMenuClick,
  isMenuOpen = false,
}) => {
  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between border-b border-border bg-white px-4">
      <div className="flex min-w-0 items-center gap-2">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            aria-label={isMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        )}

        <div className="flex min-w-0 items-center gap-2">
          <Store className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate text-base font-semibold text-foreground">
            Kasir Warung
          </span>
          {title && title !== 'Kasir Warung' && (
            <>
              <span className="text-muted-foreground" aria-hidden="true">
                /
              </span>
              <span className="truncate text-sm font-medium text-muted-foreground">
                {title}
              </span>
            </>
          )}
        </div>
      </div>

      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
};

export default TopNavbar;

