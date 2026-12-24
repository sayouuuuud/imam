// Read-only audit of published book files. Keep its output outside the repo.
import { createClient } from "@supabase/supabase-js"
import { writeFile } from "node:fs/promises"

const output = process.argv[2]
if (!output || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  throw new Error("Provide an output path and Supabase connection variables")
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const data = []
let cursor = null
for (;;) {
  let query = db.from("books")
    .select("id,title,pdf_type,pdf_external_url,pdf_file_path,file_url")
    .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true").order("id").limit(500)
  if (cursor) query = query.gt("id", cursor)
  const { data: page, error } = await query
  if (error) throw error
  if (!page.length) break
  data.push(...page)
  cursor = page[page.length - 1].id
}

function source(book) {
  if (book.pdf_type === "external" && book.pdf_external_url) return book.pdf_external_url
  if (book.pdf_file_path?.startsWith("uploads/")) return book.pdf_file_path
  return book.file_url || book.pdf_file_path
}

function allowed(url) {
  return url.protocol === "https:" && !url.username && !url.password &&
    (url.hostname === "utfs.io" || url.hostname === "ufs.sh" || url.hostname.endsWith(".ufs.sh"))
}

async function inspect(raw) {
  let url
  try { url = new URL(raw) } catch { return { status: "review", reason: "Missing or unsupported file location" } }
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!allowed(url)) return { status: "review", reason: "File host requires separate review" }
    try {
      const response = await fetch(url, {
        redirect: "manual", headers: { Range: "bytes=0-1023" }, signal: AbortSignal.timeout(25000),
      })
      if (response.status >= 300 && response.status < 400) {
        const next = response.headers.get("location")
        await response.body?.cancel()
        if (!next) return { status: "review", reason: "Redirect without location" }
        url = new URL(next, url)
        continue
      }
      if (!response.ok) {
        await response.body?.cancel()
        return { status: "failed", reason: `HTTP ${response.status}` }
      }
      const reader = response.body?.getReader()
      if (!reader) return { status: "failed", reason: "Empty response" }
      const chunks = []
      let size = 0
      while (size < 1024) {
        const part = await reader.read()
        if (part.done) break
        chunks.push(part.value)
        size += part.value.length
      }
      await reader.cancel()
      const prefix = Buffer.concat(chunks).subarray(0, 1024)
      return prefix.includes(Buffer.from("%PDF-"))
        ? { status: "ok", contentType: response.headers.get("content-type") }
        : { status: "review", reason: "No PDF signature in the first 1024 bytes", contentType: response.headers.get("content-type") }
    } catch (error) {
      return { status: "review", reason: `Request error: ${error instanceof Error ? error.message : String(error)}` }
    }
  }
  return { status: "review", reason: "Too many redirects" }
}

const results = new Array(data.length)
let next = 0
async function worker() {
  while (next < data.length) {
    const index = next++
    const book = data[index]
    results[index] = { id: book.id, title: book.title, ...await inspect(source(book)) }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}
await Promise.all([worker(), worker()])
await writeFile(output, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2), { mode: 0o600 })
const totals = results.reduce((counts, result) => ({ ...counts, [result.status]: (counts[result.status] || 0) + 1 }), {})
console.log(JSON.stringify({ total: results.length, totals, issues: results.filter((result) => result.status !== "ok") }, null, 2))
