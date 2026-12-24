// Read-only HEAD checks of distinct, public Open Graph images from a crawl.
// Results can contain source URLs and should remain in the private run folder.
import { appendFile, readFile } from "node:fs/promises"

const [output, ...inputs] = process.argv.slice(2)
if (!output || !inputs.length) throw new Error("Provide an output JSONL file followed by crawl JSONL files")
const pages = new Map()
for (const input of inputs) {
  for (const line of (await readFile(input, "utf8")).split("\n").filter(Boolean)) {
    const page = JSON.parse(line)
    if (page.status === 200) pages.set(page.path, page)
  }
}
const imagePages = new Map()
for (const page of pages.values()) {
  if (!page.ogImage) continue
  if (!imagePages.has(page.ogImage)) imagePages.set(page.ogImage, [])
  imagePages.get(page.ogImage).push(page.path)
}
const prior = await readFile(output, "utf8").catch((error) => error.code === "ENOENT" ? "" : Promise.reject(error))
const done = new Set(prior.split("\n").filter(Boolean).map((line) => JSON.parse(line).url))
const images = [...imagePages].filter(([url]) => !done.has(url))

function permitted(url) {
  return url.protocol === "https:" && !url.username && !url.password &&
    (url.hostname === "www.alukah.net" || url.hostname === "utfs.io" || url.hostname === "ufs.sh" || url.hostname.endsWith(".ufs.sh"))
}
async function inspect(raw) {
  let url
  try { url = new URL(raw) } catch { return { status: "review", reason: "Invalid URL" } }
  if (!permitted(url)) return { status: "review", reason: "Host requires separate verification" }
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!permitted(url)) return { status: "review", reason: "Redirect host requires separate verification" }
    try {
      let response
      for (let attempt = 0; attempt < 2; attempt++) {
        response = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(15000) })
        if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
          await new Promise((resolve) => setTimeout(resolve, 2000))
          continue
        }
        break
      }
      if (response.status >= 300 && response.status < 400) {
        const next = response.headers.get("location")
        if (!next) return { status: "review", reason: "Redirect without location" }
        url = new URL(next, url)
        continue
      }
      const contentType = response.headers.get("content-type") || ""
      if (response.ok && contentType.toLowerCase().startsWith("image/")) return { status: "ok", http: response.status, contentType }
      if (response.status === 404 || response.status === 410) return { status: "failed", http: response.status }
      return { status: "review", http: response.status, contentType }
    } catch (error) {
      return { status: "review", reason: `Request error: ${error instanceof Error ? error.message : String(error)}` }
    }
  }
  return { status: "review", reason: "Too many redirects" }
}
let next = 0, complete = 0
async function worker() {
  while (next < images.length) {
    const [url, paths] = images[next++]
    const result = { url, paths, ...await inspect(url) }
    await appendFile(output, JSON.stringify(result) + "\n", { mode: 0o600 })
    complete++
    if (complete % 50 === 0 || complete === images.length) console.log(`checked ${complete}/${images.length}`)
    let shouldWait = false
    try { shouldWait = permitted(new URL(url)) } catch {}
    if (shouldWait) await new Promise((resolve) => setTimeout(resolve, 500))
  }
}
await Promise.all([worker(), worker()])
