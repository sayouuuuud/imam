"use client"

import { ANALYTICS_BATCH_LIMIT, type ContentView, type PageVisit } from "@/lib/analytics-events"

const visits: PageVisit[] = []
const contentViews: ContentView[] = []
let timer: ReturnType<typeof setTimeout> | undefined

function takeWithinByteBudget() {
  const batch = {
    visits: visits.splice(0, ANALYTICS_BATCH_LIMIT),
    contentViews: contentViews.splice(0, ANALYTICS_BATCH_LIMIT),
  }
  // A keepalive body has a browser limit of 64 KiB, shared by in-flight requests.
  while (batch.visits.length && new Blob([JSON.stringify(batch)]).size > 24 * 1024) {
    visits.unshift(batch.visits.pop()!)
  }
  return batch
}

export function flushAnalytics() {
  clearTimeout(timer)
  timer = undefined
  if (!visits.length && !contentViews.length) return

  const batch = takeWithinByteBudget()
  void fetch("/api/analytics/page-view", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(batch),
    keepalive: true,
  }).catch(() => {
    // Analytics is best effort; retrying can duplicate a committed batch.
  })

  if (visits.length || contentViews.length) scheduleFlush()
}

function scheduleFlush() {
  if (!timer) timer = setTimeout(flushAnalytics, 8000)
}

export function queuePageVisit(visit: PageVisit) {
  visits.push(visit)
  if (visits.length >= ANALYTICS_BATCH_LIMIT) flushAnalytics()
  else scheduleFlush()
}

export function queueContentView(view: ContentView) {
  contentViews.push(view)
  if (contentViews.length >= ANALYTICS_BATCH_LIMIT) flushAnalytics()
  else scheduleFlush()
}
