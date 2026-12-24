import { publicImageOrigin } from "@/lib/utils/public-image"

export const dynamic = "force-dynamic"
const MAX_BYTES = 10 * 1024 * 1024
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"])

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const origin = publicImageOrigin((await params).key)
  if (!origin) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } })

  try {
    const response = await fetch(origin, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(15000) })
    const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase()
    const size = Number(response.headers.get("content-length"))
    if (!response.ok || !IMAGE_TYPES.has(type) || size > MAX_BYTES || !response.body) {
      await response.body?.cancel()
      return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } })
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let length = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.length
      if (length > MAX_BYTES) {
        await reader.cancel()
        return new Response("Image too large", { status: 502, headers: { "Cache-Control": "no-store" } })
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(length)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
    return new Response(bytes, { headers: {
      "Content-Type": type,
      "Content-Length": String(length),
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    } })
  } catch (error) {
    console.error("Public image fetch failed", error instanceof Error ? error.message : "unknown error")
    return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
