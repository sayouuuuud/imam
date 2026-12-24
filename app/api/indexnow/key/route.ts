import { NextResponse } from "next/server"
import { indexNowKey } from "@/lib/seo/indexnow-key"

export const dynamic = "force-dynamic"
export const revalidate = 0

/**
 * Serves the IndexNow key as plain text.
 * IndexNow (api.indexnow.org) fetches this URL to verify that the site owner
 * controls the domain (via `keyLocation` in the submission payload).
 *
 * Response MUST be:
 *  - Content-Type: text/plain
 *  - Body: the exact key string (no whitespace, no quotes, no JSON)
 */
export async function GET(request: Request) {
    const key = indexNowKey()
    const requested = new URL(request.url).searchParams.get("key")
    if (requested !== null && requested !== key) return new NextResponse("Not found", { status: 404 })
    return new NextResponse(key, {
        status: 200,
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
        },
    })
}
