import { indexNowKey } from "@/lib/seo/indexnow-key"
import { createSitemapChunk, xmlResponse } from "@/lib/seo/sitemap-data"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (key.startsWith("sitemap-") && key.endsWith(".xml")) {
    try {
      const xml = await createSitemapChunk(key)
      return xml === null ? new Response("Not found", { status: 404 }) : xmlResponse(xml)
    } catch (error) {
      console.error("Sitemap chunk generation failed", error)
      return new Response("Sitemap temporarily unavailable", { status: 503 })
    }
  }
  const token = indexNowKey()
  if (key !== `${token}.txt`) return new Response("Not found", { status: 404 })
  return new Response(token, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  })
}
