// Follow the ordinary, unfiltered archive pagination on the local site.
import { appendFile, readFile } from "node:fs/promises"
import { JSDOM } from "jsdom"

const [origin, output] = process.argv.slice(2)
if (!origin || !output) throw new Error("Usage: node scripts/seo-list-crawl.mjs http://127.0.0.1:3000 /private/list-crawl.jsonl")
const base = new URL(origin)
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(base.hostname)) throw new Error("Local origin required")
const roots = new Set(["/khutba", "/articles", "/books", "/videos", "/dars/all"])
const pending = [...roots]
const seen = new Set(pending)
const previous = await readFile(output, "utf8").catch((e) => e.code === "ENOENT" ? "" : Promise.reject(e))
const saved = new Map(previous.split("\n").filter(Boolean).map((line) => {
  const row = JSON.parse(line)
  return [row.path, row]
}))
let completed = 0

function enqueue(value) {
  let url
  try { url = new URL(value, base) } catch { return }
  if (url.origin !== base.origin || !roots.has(url.pathname)) return
  const params = url.searchParams
  if ([...params.keys()].some((k) => k !== "page")) return
  const page = params.get("page")
  if (page && (!/^\d+$/.test(page) || Number(page) < 1 || Number(page) > 10000)) return
  const path = url.pathname + (page && Number(page) > 1 ? `?page=${Number(page)}` : "")
  if (!seen.has(path)) { seen.add(path); pending.push(path) }
}

while (pending.length) {
  const path = pending.shift()
  let row = saved.get(path)
  if (!row || row.status !== 200) {
    try {
      const response = await fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(45000) })
      const doc = new JSDOM(await response.text(), { url: new URL(path, base) }).window.document
      const links = [...doc.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter(Boolean)
      row = { path, status: response.status, links }
      doc.defaultView.close()
    } catch (error) { row = { path, error: String(error), links: [] } }
    await appendFile(output, JSON.stringify(row) + "\n", { mode: 0o600 })
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  for (const link of row.links) enqueue(link)
  if (++completed % 20 === 0) console.log(`checked ${completed}, queued ${pending.length}`)
}
console.log(`checked ${completed} archive pages`)
