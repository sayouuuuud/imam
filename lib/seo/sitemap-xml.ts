export const SITEMAP_CHUNK_SIZE = 10000
export const SITEMAP_TABLES = ["sermons", "lessons", "books", "articles", "media"] as const
export type SitemapTable = (typeof SITEMAP_TABLES)[number]
export const STATIC_SITEMAP_PATHS = ["", "/about", "/contact", "/dars", "/dars/all", "/khutba", "/books", "/articles", "/videos", "/schedule", "/projects", "/privacy", "/terms"]

export async function collectSitemapChunk<T extends { id: string }>(
  offset: number,
  read: (cursor: string | undefined, offset: number, limit: number) => Promise<T[]>,
): Promise<T[]> {
  const result: T[] = []
  let cursor: string | undefined
  while (result.length < SITEMAP_CHUNK_SIZE) {
    const rows = await read(cursor, offset, 500)
    if (!rows.length) break
    for (const row of rows) {
      if (!row.id || (cursor && row.id <= cursor)) throw new Error("Sitemap cursor did not advance")
      result.push(row)
      cursor = row.id
      if (result.length === SITEMAP_CHUNK_SIZE) break
    }
  }
  return result
}

export function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;")
}

export function sitemapIndex(base: string, counts: Record<SitemapTable, number>): string {
  const paths = ["/sitemap-static.xml"]
  for (const table of SITEMAP_TABLES) {
    const count = counts[table]
    if (!Number.isSafeInteger(count) || count < 0) throw new Error(`Invalid sitemap count for ${table}`)
    for (let i = 0; i < Math.ceil(count / SITEMAP_CHUNK_SIZE); i++) paths.push(`/sitemap-${table}-${i}.xml`)
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<sitemap><loc>${escapeXml(base + p)}</loc></sitemap>`).join("")}</sitemapindex>`
}

export function sitemapUrls(urls: string[]): string {
  if (urls.length > 50000) throw new Error("Sitemap URL limit exceeded")
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${escapeXml(u)}</loc></url>`).join("")}</urlset>`
  if (new TextEncoder().encode(xml).byteLength > 52428800) throw new Error("Sitemap size limit exceeded")
  return xml
}
