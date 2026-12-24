import { ReactNode } from 'react'

export const Card = ({ title, children, className }: { title?: string; children: ReactNode; className?: string }) => {
  return (
    <div className="bg-background rounded-lg border border-border p-4 shadow-sm {className}">
      {title && (
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-medium text-sm">{title}</h3>
        </div>
      )}
      <div className="space-y-2">{children}</div>
    </div>
  )
}