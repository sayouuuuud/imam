// Combine page and archive crawls and follow only links from the homepage.
import { readFile } from "node:fs/promises"

const [baseUrl, pageFile, listFile, updatedFile] = process.argv.slice(2)
if (!baseUrl || !pageFile || !listFile) throw new Error("Usage: node scripts/seo-link-coverage.mjs https://example.com pages.jsonl lists.jsonl")
const base = new URL(baseUrl)
const pages = new Map()
const all = new Map()
for (const [file, target] of [[pageFile, pages], [listFile, all]]) {
  for (const line of (await readFile(file, "utf8")).split("\n").filter(Boolean)) {
    const row = JSON.parse(line)
    target.set(row.path, row)
    all.set(row.path, row)
  }
}
if (updatedFile) {
  for (const line of (await readFile(updatedFile, "utf8")).split("\n").filter(Boolean)) {
    const row = JSON.parse(line)
    if (pages.has(row.path)) pages.set(row.path, row)
    all.set(row.path, row)
  }
}
const visited = new Set(["/"])
const queue = ["/"]
for (let i = 0; i < queue.length; i++) {
  const path = queue[i]
  const row = all.get(path)
  if (!row || row.status !== 200) continue
  for (const href of row.links || []) {
    let url
    try { url = new URL(href, new URL(path, base)) } catch { continue }
    if (url.origin !== base.origin && url.origin !== "http://127.0.0.1:3000") continue
    const target = url.pathname + url.search
    if (all.has(target) && !visited.has(target)) { visited.add(target); queue.push(target) }
  }
}
const targetPages = [...pages.keys()].filter((p) => /^\/(khutba|articles|books|videos|dars)\//.test(p) && p !== "/dars/all")
const failures = [...pages.values()].filter((p) => p.status !== 200).map((p) => p.path)
const unvisited = targetPages.filter((p) => !visited.has(p))
console.log(JSON.stringify({ pages: targetPages.length, reachable: targetPages.length - unvisited.length,
  unvisited, fetchFailures: failures }, null, 2))
if (failures.length || unvisited.length) process.exitCode = 1
