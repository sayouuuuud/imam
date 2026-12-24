import { createSitemapIndex, xmlResponse } from "@/lib/seo/sitemap-data"

export const revalidate = 300
export async function GET() {
  try {
    return xmlResponse(await createSitemapIndex())
  } catch (error) {
    console.error("Sitemap index generation failed", error)
    return new Response("Sitemap temporarily unavailable", { status: 503 })
  }
}
