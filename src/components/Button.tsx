import React from 'react'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  width?: string
  asButton?: boolean
}

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  width,
  className = '',
  style,
  type = 'button',
  asButton = true,
  ...props
}: ButtonProps) => {
  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-primary text-primary-foreground hover:bg-[#3A281C] active:bg-[#2E1F16]',
    secondary: 'bg-secondary text-secondary-foreground border border-border hover:bg-[#E2D6C2]',
    ghost: 'bg-transparent text-foreground hover:bg-muted',
    destructive: 'bg-destructive text-destructive-foreground hover:bg-[#931C13]',
  }

  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-sm',
    md: 'min-h-[44px] px-4 py-2 text-sm',
    lg: 'min-h-[48px] px-6 py-3 text-base',
  }

  const widthClass = width === 'full' ? 'w-full' : width?.startsWith('w-') ? width : ''
  const mergedStyle: React.CSSProperties | undefined =
    width && !widthClass ? { width, ...style } : style

  const combined = [
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
    widthClass,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (!asButton) {
    return (
      <span className={combined} style={mergedStyle}>
        {children}
      </span>
    )
  }

  return (
    <button type={type} className={combined} style={mergedStyle} {...props}>
      {children}
    </button>
  )
}
