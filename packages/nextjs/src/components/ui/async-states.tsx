import type { ReactNode } from 'react'
import Link from 'next/link'
import { PackageOpen, AlertCircle } from 'lucide-react'

type ErrorStateProps = {
  title?: string
  message?: string
  actionLabel?: string
  actionHref?: string
}

type EmptyStateProps = {
  title?: string
  message?: string
  actionLabel?: string
  actionHref?: string
  icon?: ReactNode
}

export function ErrorState({
  title = 'Something went wrong.',
  message = 'Please try refreshing the page.',
  actionLabel,
  actionHref,
}: ErrorStateProps) {
  return (
    <div className="animate-fade-in-up text-center py-24 text-gray-500">
      <AlertCircle className="mx-auto mb-4 text-red-300" size={48} strokeWidth={1.5} />
      <p className="text-lg font-medium mb-2 text-gray-700">{title}</p>
      <p className="text-sm">{message}</p>
      {actionLabel && actionHref && (
        <Link href={actionHref} className="inline-block text-sm text-green-700 hover:underline mt-3">
          {actionLabel}
        </Link>
      )}
    </div>
  )
}

export function EmptyState({
  title = 'No items found.',
  message,
  actionLabel,
  actionHref,
  icon,
}: EmptyStateProps) {
  return (
    <div className="animate-fade-in-up text-center py-24 text-gray-500">
      <div className="mx-auto mb-4 text-gray-300">
        {icon ?? <PackageOpen size={48} strokeWidth={1.5} />}
      </div>
      <p className="text-lg font-medium mb-2 text-gray-700">{title}</p>
      {message && <p className="text-sm">{message}</p>}
      {actionLabel && actionHref && (
        <Link href={actionHref} className="inline-block text-sm text-green-700 hover:underline mt-3 font-medium">
          {actionLabel}
        </Link>
      )}
    </div>
  )
}
