import * as React from 'react'
import { cn } from '@/lib/utils'

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline'
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
        variant === 'default' && 'border-transparent bg-blue-600 text-white',
        variant === 'secondary' && 'border-transparent bg-slate-700 text-slate-200',
        variant === 'destructive' && 'border-transparent bg-red-600 text-white',
        variant === 'outline' && 'text-slate-200 border-slate-600',
        className
      )}
      {...props}
    />
  )
}
