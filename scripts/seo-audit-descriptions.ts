/**
 * Read-only review of public content. Writes only to a new explicit local file.
 * NODE_USE_ENV_PROXY=1 node --env-file=.env.local scripts/seo-audit-descriptions.ts /private/path/report.json
 */
import { createClient } from "@supabase/supabase-js"
import { createHash } from "node:crypto"
import { writeFile } from "node:fs/promises"
// Node's built-in TypeScript runner needs the extension.
// @ts-ignore TS5097
import { seoDescription, cleanSeoText } from "../lib/seo/description.ts"

async function main() {
const output = process.argv[2]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!output || !url || !key) throw new Error("Pass an output path and configure the public Supabase URL and key.")
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const sources = {
  sermons: "id,slug,title,seo_description,description,content,transcript",
  articles: "id,slug,title,seo_description,excerpt,content",
  books: "id,slug,title,description,author,author_name",
  lessons: "id,slug,title,description,content",
  media: "id,title,description",
} as const

const rows: Array<Record<string, unknown>> = []
for (const [kind, select] of Object.entries(sources)) {
  let cursor: string | undefined
  for (;;) {
    let query = supabase.from(kind).select(select)
      .eq("publish_status", "published")
      .or("is_active.is.null,is_active.eq.true")
      .order("id", { ascending: true }).limit(100)
    if (kind === "media") query = query.eq("type", "video")
    if (cursor) query = query.gt("id", cursor)
    const { data, error } = await query
    if (error) throw new Error(`${kind}: ${error.message}`)
    const page = (data || []) as unknown as Array<Record<string, string | null>>
    if (!page.length) break
    for (const row of page) {
      const title = row.title || ""
      const fields = kind === "sermons"
        ? [row.seo_description, row.description, row.content, row.transcript]
        : kind === "articles" ? [row.seo_description, row.excerpt, row.content]
        : [row.description, row.content]
      const videoText = kind === "media" ? cleanSeoText(row.description) : ""
      const videoPlaceholder = kind === "media" &&
        (!videoText || ["no description available", "الوصف", "-", "لا يوجد وصف"].includes(videoText.toLowerCase()))
      const description = videoPlaceholder ? undefined : seoDescription(title, ...fields)
      const bookFallback = kind === "books" && !description
        ? `كتاب ${cleanSeoText(title)}${row.author_name || row.author ? `، تأليف ${cleanSeoText(row.author_name || row.author)}` : ""}.`
        : undefined
      const fingerprint = createHash("sha256").update(JSON.stringify(row)).digest("hex")
      rows.push({ kind, id: row.id, slug: row.slug || null, sourceHash: fingerprint,
        candidate: description || bookFallback || null,
        basis: description ? "source" : bookFallback ? "book-fallback" : "needs-review" })
    }
    const last = page[page.length - 1].id
    if (!last || last === cursor) throw new Error(`${kind}: cursor did not advance`)
    cursor = last
  }
}
await writeFile(output, JSON.stringify({ createdAt: new Date().toISOString(), project: new URL(url).hostname,
  records: rows }, null, 2), { flag: "wx", mode: 0o600 })
const summary: Record<string, { total: number; needsReview: number; bookFallback: number }> = {}
for (const row of rows) {
  const kind = String(row.kind)
  const count = summary[kind] ||= { total: 0, needsReview: 0, bookFallback: 0 }
  count.total++
  if (row.basis === "needs-review") count.needsReview++
  if (row.basis === "book-fallback") count.bookFallback++
}
console.log(JSON.stringify(summary, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
