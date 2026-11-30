import { type NextRequest, NextResponse } from "next/server"
import { createPublicClient } from "@/lib/supabase/public"
import { publicB2FileUrl } from "@/lib/utils/public-media"

export const runtime = "nodejs"

const countableTables = ["books", "lessons", "sermons"]
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const key = searchParams.get("key")
  const format = searchParams.get("format")
  const isDownload = searchParams.get("download") === "true"
  const id = searchParams.get("id")
  const table = searchParams.get("table") || "books"

  if (!key) {
    return format === "json"
      ? NextResponse.json({ success: false, error: "Missing key" }, { status: 400 })
      : new NextResponse("Missing key", { status: 400 })
  }

  try {
    const isExternal = /^https?:\/\//i.test(key)
    const response = NextResponse.redirect(isExternal ? key : publicB2FileUrl(key))
    if (isDownload) response.headers.set("Cache-Control", "private, no-store")
    else if (!isExternal && key.startsWith("uploads/") && !format) {
      response.headers.set("Cache-Control", "public, max-age=300, s-maxage=86400, stale-while-revalidate=3600")
    }

    if (isDownload && id && uuid.test(id) && countableTables.includes(table)) {
      try {
        const supabase = createPublicClient()
        const { error } = await supabase.rpc("increment_downloads", { row_id: id, table_name: table })
        if (error) {
          const { data: item } = await supabase.from(table).select("download_count").eq("id", id).single()
          if (item) {
            await supabase.from(table).update({ download_count: (item.download_count || 0) + 1 }).eq("id", id)
          }
        }
      } catch (error) {
        console.error("[download] Could not count download:", error)
      }
    }

    return response
  } catch (error) {
    console.error("[download] Could not resolve file:", error)
    return NextResponse.json({ error: "Server Error" }, { status: 500 })
  }
}
