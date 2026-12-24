import { createPublicClient } from "@/lib/supabase/public"
import { contentPath } from "@/lib/seo/paths"
import { SITEMAP_CHUNK_SIZE, SITEMAP_TABLES, STATIC_SITEMAP_PATHS, collectSitemapChunk, sitemapIndex, sitemapUrls, type SitemapTable } from "@/lib/seo/sitemap-xml"

const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://elsayedmourad.com").replace(/\/$/, "")
const prefix: Record<SitemapTable, string> = {
  sermons: "khutba", lessons: "dars", books: "books", articles: "articles", media: "videos",
}

export async function createSitemapIndex(): Promise<string> {
  const supabase = createPublicClient()
  const entries = await Promise.all(SITEMAP_TABLES.map(async (table) => {
    let query = supabase.from(table).select("id", { count: "exact", head: true })
      .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
    if (table === "media") query = query.eq("type", "video")
    const { count, error } = await query
    if (error || count === null) throw new Error(`Sitemap count failed for ${table}`)
    return [table, count] as const
  }))
  return sitemapIndex(base, Object.fromEntries(entries) as Record<SitemapTable, number>)
}

export async function createSitemapChunk(key: string): Promise<string | null> {
  if (key === "sitemap-static.xml") return sitemapUrls(STATIC_SITEMAP_PATHS.map((path) => base + path))
  const match = /^sitemap-(sermons|lessons|books|articles|media)-(0|[1-9][0-9]{0,5})\.xml$/.exec(key)
  if (!match) return null
  const table = match[1] as SitemapTable
  const offset = Number(match[2]) * SITEMAP_CHUNK_SIZE
  const supabase = createPublicClient()
  const rows = await collectSitemapChunk(offset, async (cursor, start, limit) => {
    let query = supabase.from(table).select(table === "media" ? "id" : "id,slug")
      .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
      .order("id", { ascending: true })
    if (table === "media") query = query.eq("type", "video")
    if (cursor) query = query.gt("id", cursor).limit(limit)
    else query = query.range(start, start + limit - 1)
    const { data, error } = await query
    if (error) throw new Error(`Sitemap read failed for ${table}`)
    return (data || []) as unknown as Array<{ id: string; slug?: string | null }>
  })
  return sitemapUrls(rows.map((row) => base + contentPath(prefix[table], row.slug, row.id)))
}

export function xmlResponse(xml: string): Response {
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=60" } })
}
