import { ReactNode } from 'react'

export const Card = ({
  title,
  children,
  className = '',
}: {
  title?: string
  children: ReactNode
  className?: string
}) => {
  return (
    <div className={`rounded-xl border border-border bg-[#FFFDF9] p-4 shadow-sm ${className}`}>
      {title && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        </div>
      )}
      <div className="space-y-2">{children}</div>
    </div>
  )
}
