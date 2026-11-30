import { NextResponse } from "next/server"
import { analyticsBodySchema } from "@/lib/analytics-events"
import { incrementContentViews } from "@/lib/content-views"
import { createPublicClient } from "@/lib/supabase/public"

const maxBodyLength = 32 * 1024

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Cross-site analytics are not accepted" }, { status: 403 })
  }
  if (Number(request.headers.get("content-length")) > maxBodyLength) {
    return NextResponse.json({ error: "Analytics payload too large" }, { status: 413 })
  }

  const body = await request.text().catch(() => "")
  if (body.length > maxBodyLength) {
    return NextResponse.json({ error: "Analytics payload too large" }, { status: 413 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const parsed = analyticsBodySchema.safeParse(payload)
  if (!parsed.success) return NextResponse.json({ error: "Invalid analytics events" }, { status: 400 })

  const { visits, contentViews } = parsed.data
  const country = request.headers.get("x-vercel-ip-country") || request.headers.get("x-country") || "Unknown"
  const city = request.headers.get("x-vercel-ip-city") || request.headers.get("x-city") || null

  const [saved] = await Promise.all([
    visits.length
      ? createPublicClient().from("analytics_visits").insert(
          visits.map((visit) => ({ ...visit, device_type: visit.device_type || "desktop", country, city })),
        )
      : null,
    incrementContentViews(contentViews),
  ])

  if (saved?.error) {
    console.error("[analytics] Could not save page visits:", saved.error.message)
    return NextResponse.json({ error: "Failed to track page view" }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
