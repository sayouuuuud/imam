"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { flushAnalytics, queuePageVisit } from "@/lib/analytics-queue"

let visitorId: string | null = null

export function AnalyticsTracker() {
  const pathname = usePathname()
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    if (!pathname || pathname === lastPath.current) return
    lastPath.current = pathname
    if (pathname.startsWith("/admin") || pathname.startsWith("/api")) return

    if (!visitorId) {
      try {
        visitorId = localStorage.getItem("visitor_id")?.slice(0, 128) || crypto.randomUUID()
        localStorage.setItem("visitor_id", visitorId)
      } catch {
        visitorId = crypto.randomUUID()
      }
    }

    const userAgent = navigator.userAgent
    queuePageVisit({
      page_path: pathname.slice(0, 2048),
      visitor_id: visitorId,
      device_type: /tablet|ipad/i.test(userAgent) ? "tablet" : /mobile/i.test(userAgent) ? "mobile" : "desktop",
      browser: getBrowser(userAgent),
      os: getOS(userAgent),
      user_agent: userAgent.slice(0, 512),
      referrer: document.referrer.slice(0, 2048) || null,
    })
  }, [pathname])

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flushAnalytics()
    }
    document.addEventListener("visibilitychange", flushWhenHidden)
    window.addEventListener("pagehide", flushAnalytics)
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden)
      window.removeEventListener("pagehide", flushAnalytics)
    }
  }, [])

  return null
}

function getBrowser(userAgent: string): string {
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    if (userAgent.includes('Opera')) return 'Opera';
    return 'Other';
}

function getOS(userAgent: string): string {
    if (userAgent.includes('Windows')) return 'Windows';
    if (userAgent.includes('Mac')) return 'macOS';
    if (userAgent.includes('Linux')) return 'Linux';
    if (userAgent.includes('Android')) return 'Android';
    if (userAgent.includes('iOS') || userAgent.includes('iPhone') || userAgent.includes('iPad')) return 'iOS';
    return 'Other';
}
