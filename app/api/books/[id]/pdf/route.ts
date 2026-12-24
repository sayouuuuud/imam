import { NextResponse, type NextRequest } from "next/server"
import { createPublicClient } from "@/lib/supabase/public"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) return new NextResponse("Not found", { status: 404 })
  const { data: book, error } = await createPublicClient().from("books")
    .select("id, title, pdf_type, pdf_external_url, pdf_file_path, file_url")
    .eq("id", id).eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
    .maybeSingle()
  if (error) return new NextResponse("Temporarily unavailable", { status: 503 })
  if (!book) return new NextResponse("Not found", { status: 404 })
  const download = request.nextUrl.searchParams.get("download") === "1"
  const file = book.pdf_type === "external" && book.pdf_external_url
    ? book.pdf_external_url
    : book.pdf_file_path?.startsWith("uploads/") ? book.pdf_file_path : book.file_url || book.pdf_file_path
  if (!file) return new NextResponse("Not found", { status: 404 })

  let destination: URL
  if (file.startsWith("uploads/")) {
    destination = new URL("/api/download", request.url)
    destination.searchParams.set("key", file)
    if (download) {
      destination.searchParams.set("download", "true")
      destination.searchParams.set("filename", `${book.title || "book"}.pdf`)
      destination.searchParams.set("id", id)
    }
  } else if (/^https?:\/\//i.test(file) || file.startsWith("split:") || file.startsWith("manifest:")) {
    destination = new URL("/api/download-pdf", request.url)
    destination.searchParams.set("url", file)
    if (download) destination.searchParams.set("id", id)
    else destination.searchParams.set("inline", "true")
  } else {
    return new NextResponse("Not found", { status: 404 })
  }
  // A relative Location works behind proxies and does not trust the Host header.
  const response = new NextResponse(null, {
    status: 302,
    headers: { Location: `${destination.pathname}${destination.search}` },
  })
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
