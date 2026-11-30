"use client"

import { useEffect } from "react"
import { queueContentView } from "@/lib/analytics-queue"
import type { ContentView } from "@/lib/analytics-events"

interface ViewTrackerProps {
  table: ContentView["table"]
  id: string
}

/**
 * Fires a single view-count increment per item per browser session.
 *
 * This is a client component so search engine crawlers (which don't execute
 * the POST) never inflate the count, and so the server page itself stays
 * cacheable — it no longer writes to the database on every render.
 */
export function ViewTracker({ table, id }: ViewTrackerProps) {
  useEffect(() => {
    if (!id) return

    const storageKey = `viewed:${table}:${id}`
    try {
      if (sessionStorage.getItem(storageKey)) return
      sessionStorage.setItem(storageKey, "1")
    } catch {
      return
    }
    queueContentView({ table, id })
  }, [table, id])

  return null
}
