// Read-only duplicate candidates. Matching titles or even identical text do
// not by themselves authorize deletion, canonical changes, or redirects.
import { createClient } from "@supabase/supabase-js"
import { createHash } from "node:crypto"
import { writeFile } from "node:fs/promises"
import { cleanSeoText } from "../lib/seo/description.ts"

const output = process.argv[2]
if (!output || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  throw new Error("Provide a private report path and Supabase connection variables")
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const tables = {
  sermons: "id,slug,title,content,created_at",
  articles: "id,slug,title,content,created_at",
  lessons: "id,slug,title,content,created_at",
  books: "id,slug,title,pdf_type,pdf_external_url,pdf_file_path,file_url,created_at",
  media: "id,title,url,created_at",
}
const digest = (value) => createHash("sha256").update(value).digest("hex")
const report = { generatedAt: new Date().toISOString(), kinds: {} }
for (const [table, columns] of Object.entries(tables)) {
  let cursor = null
  const records = []
  for (;;) {
    let query = db.from(table).select(columns).eq("publish_status", "published")
      .or("is_active.is.null,is_active.eq.true").order("id").limit(100)
    if (table === "media") query = query.eq("type", "video")
    if (cursor) query = query.gt("id", cursor)
    const { data, error } = await query
    if (error) throw new Error(`${table}: ${error.message}`)
    if (!data.length) break
    for (const row of data) {
      const title = cleanSeoText(row.title).normalize("NFKC")
      let material = "", sourceType = ""
      if (["sermons", "articles", "lessons"].includes(table)) {
        material = cleanSeoText(row.content).normalize("NFKC")
        sourceType = "normalized-body"
        if (material.length < 100) material = ""
      } else if (table === "books") {
        material = (row.pdf_type === "external" && row.pdf_external_url) ||
          (row.pdf_file_path?.startsWith("uploads/") ? row.pdf_file_path : row.file_url || row.pdf_file_path) || ""
        sourceType = "file-location"
      } else {
        material = row.url || ""
        sourceType = "video-location"
      }
      records.push({ id: row.id, slug: row.slug || null, title, createdAt: row.created_at,
        sourceType, sourceHash: material ? digest(material) : null })
    }
    cursor = data.at(-1).id
  }
  const titles = new Map(), sources = new Map()
  for (const row of records) {
    if (row.title) titles.set(row.title, [...(titles.get(row.title) || []), row])
    if (row.sourceHash) sources.set(row.sourceHash, [...(sources.get(row.sourceHash) || []), row])
  }
  report.kinds[table] = {
    total: records.length,
    titleGroups: [...titles.values()].filter((group) => group.length > 1),
    matchingSourceGroups: [...sources.values()].filter((group) => group.length > 1),
  }
}
await writeFile(output, JSON.stringify(report, null, 2), { mode: 0o600 })
console.log(JSON.stringify(Object.fromEntries(Object.entries(report.kinds).map(([kind, result]) => [kind, {
  total: result.total, titleGroups: result.titleGroups.length, matchingSourceGroups: result.matchingSourceGroups.length,
}])), null, 2))
