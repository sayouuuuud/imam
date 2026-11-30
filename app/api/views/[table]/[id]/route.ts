import { NextRequest, NextResponse } from "next/server"
import { contentViewSchema } from "@/lib/analytics-events"
import { incrementContentViews } from "@/lib/content-views"

export async function POST(_request: NextRequest, { params }: { params: Promise<{ table: string; id: string }> }) {
  const view = contentViewSchema.safeParse(await params)
  if (!view.success) return NextResponse.json({ error: "بيانات المشاهدة غير صالحة" }, { status: 400 })

  const [counted = false] = await incrementContentViews([view.data])
  return NextResponse.json({ ok: true, counted })
}
