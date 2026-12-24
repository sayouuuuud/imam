import type { ReactNode } from "react"
import Link from "next/link"

export function NotificationWrapper({ href, className, children }: {
  href: string | null
  className?: string
  children: ReactNode
}) {
  return href
    ? <Link href={href} className={className}>{children}</Link>
    : <div className={className}>{children}</div>
}
