// Read-only preparation for editorial review of published books without a
// description. The PDF and extracted text remain in the private workspace.
import { createClient } from "@supabase/supabase-js"
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

const directory = process.argv[2]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const maxBytes = Number(process.env.SEO_PDF_MAX_BYTES || 15000000)
if (!directory || !url || !key) throw new Error("Pass a private review directory and configure Supabase")
if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 100000000) throw new Error("Invalid PDF review size limit")
await mkdir(directory, { recursive: true, mode: 0o700 })
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const { data: books, error } = await supabase.from("books")
  .select("id,title,author,author_name,pdf_file_path")
  .eq("publish_status", "published").is("description", null)
  .or("is_active.is.null,is_active.eq.true").order("id")
if (error) throw new Error(error.message)

function allowed(url) {
  return url.protocol === "https:" && !url.username && !url.password &&
    (url.hostname === "utfs.io" || url.hostname === "ufs.sh" || url.hostname.endsWith(".ufs.sh"))
}

async function fetchPdf(raw) {
  let url = new URL(raw)
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!allowed(url)) throw new Error("Unapproved file host")
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(60000) })
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location")
      if (!next) throw new Error("Redirect without location")
      url = new URL(next, url)
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const declared = Number(res.headers.get("content-length"))
    const limit = maxBytes
    if (declared > limit) throw new Error("File exceeds review size limit")
    const chunks = []
    let size = 0
    for await (const chunk of res.body) {
      size += chunk.length
      if (size > limit) { await res.body.cancel().catch(() => {}); throw new Error("File exceeds review size limit") }
      chunks.push(chunk)
    }
    const data = Buffer.concat(chunks)
    if (data.subarray(0, 5).toString() !== "%PDF-") throw new Error("Response is not a PDF")
    return data
  }
  throw new Error("Too many redirects")
}

function extract(pdf, output) {
  return new Promise((resolve, reject) => {
    const command = spawn("pdftotext", ["-f", "1", "-l", "5", "-layout", pdf, output], { stdio: "ignore" })
    command.on("error", reject)
    command.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`pdftotext exit ${code}`)))
  })
}

let next = 0, done = 0
async function worker() {
  while (next < (books || []).length) {
    const book = books[next++]
    if (!/^[0-9a-f-]{36}$/i.test(book.id)) throw new Error("Invalid book id")
    const resultPath = path.join(directory, book.id + ".json")
    try {
      const previous = JSON.parse(await readFile(resultPath, "utf8"))
      if (previous.status === "extracted") { done++; continue }
    } catch {}
    let result = { id: book.id, title: book.title, author: book.author_name || book.author, status: "review" }
    try {
      const bytes = await fetchPdf(book.pdf_file_path)
      const pdf = path.join(directory, book.id + ".pdf")
      const text = path.join(directory, book.id + ".txt")
      await writeFile(pdf, bytes, { mode: 0o600 })
      await extract(pdf, text)
      const extracted = await readFile(text, "utf8")
      result = { ...result, status: "extracted", bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        textCharacters: extracted.trim().length, textFile: book.id + ".txt", pdfFile: book.id + ".pdf" }
    } catch (error) { result.error = String(error) }
    await writeFile(resultPath, JSON.stringify(result, null, 2), { mode: 0o600 })
    done++
    if (done % 5 === 0 || done === books.length) console.log(`reviewed ${done}/${books.length}`)
  }
}
await Promise.all([worker(), worker()])
