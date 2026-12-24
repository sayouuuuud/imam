// Read-only, resumable crawl of the local site. Output contains public page
// metadata and is deliberately kept outside the repository.
import { appendFile, readFile } from "node:fs/promises"
import { JSDOM } from "jsdom"

const [origin, output, includeFile] = process.argv.slice(2)
if (!origin || !output) throw new Error("Usage: node scripts/seo-crawl.mjs http://127.0.0.1:3000 /private/results.jsonl")
const concurrency = Number(process.env.SEO_CRAWL_CONCURRENCY || 2)
if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 4) throw new Error("Invalid crawl concurrency")
const base = new URL(origin)
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(base.hostname))
  throw new Error("Only the local site may be crawled by this script")
const response = await fetch(new URL("/sitemap.xml", base), { signal: AbortSignal.timeout(60000) })
if (!response.ok) throw new Error(`Sitemap failed: ${response.status}`)
const xml = new JSDOM(await response.text(), { contentType: "application/xml" }).window.document
let urls = [...xml.querySelectorAll("url > loc")].map((node) => new URL(node.textContent))
const indexes = [...xml.querySelectorAll("sitemap > loc")].map((node) => new URL(node.textContent))
if (indexes.length) {
  const sitemapHost = indexes[0].origin
  if (indexes.some((item) => item.origin !== sitemapHost || !/^\/sitemap-[a-z0-9-]+\.xml$/.test(item.pathname)))
    throw new Error("Invalid sitemap index entry")
  urls = []
  for (const index of indexes) {
    const child = await fetch(new URL(index.pathname, base), { signal: AbortSignal.timeout(60000) })
    if (!child.ok) throw new Error(`Sitemap chunk failed: ${child.status}`)
    const doc = new JSDOM(await child.text(), { contentType: "application/xml" }).window.document
    urls.push(...[...doc.querySelectorAll("url > loc")].map((node) => new URL(node.textContent)))
  }
}
if (!urls.length) throw new Error("Empty sitemap")
const existing = await readFile(output, "utf8").catch((error) => error.code === "ENOENT" ? "" : Promise.reject(error))
const done = new Set(existing.split("\n").filter(Boolean).map((line) => JSON.parse(line))
  .filter((row) => row.status === 200).map((row) => row.path))
const included = includeFile ? new Set(JSON.parse(await readFile(includeFile, "utf8"))) : null
const targets = urls.filter((url) => {
  const path = url.pathname + url.search
  return !done.has(path) && (!included || included.has(path))
})
let next = 0, complete = 0
async function worker() {
  while (next < targets.length) {
    const url = targets[next++]
    const path = url.pathname + url.search
    let record
    try {
      const local = new URL(path, base)
      const res = await fetch(local, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; SiteAudit/1.0)" }, signal: AbortSignal.timeout(45000) })
      const html = await res.text()
      const doc = new JSDOM(html, { url: local }).window.document
      const canonical = [...doc.querySelectorAll('link[rel="canonical"]')].map((n) => n.getAttribute("href"))
      const jsonLd = [...doc.querySelectorAll('script[type="application/ld+json"]')]
      let jsonLdErrors = 0
      for (const item of jsonLd) try { JSON.parse(item.textContent || "") } catch { jsonLdErrors++ }
      const links = [...doc.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter(Boolean)
      record = { path, status: res.status, location: res.headers.get("location"), canonical,
        title: doc.title, description: doc.querySelector('meta[name="description"]')?.getAttribute("content") || null,
        robots: doc.querySelector('meta[name="robots"]')?.getAttribute("content") || null,
        ogImage: doc.querySelector('meta[property="og:image"]')?.getAttribute("content") || null,
        h1: [...doc.querySelectorAll("h1")].map((n) => n.textContent.trim()),
        jsonLdCount: jsonLd.length, jsonLdErrors, links }
      doc.defaultView.close()
    } catch (error) { record = { path, error: String(error) } }
    await appendFile(output, JSON.stringify(record) + "\n", { mode: 0o600 })
    complete++
    if (complete % 25 === 0 || complete === targets.length)
      console.log(`completed ${complete}/${targets.length} this run`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}
await Promise.all(Array.from({ length: concurrency }, () => worker()))
