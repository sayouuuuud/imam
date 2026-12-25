import type { Metadata } from "next"

type ListParams = { page?: string; search?: string; category?: string; sort?: string }

export function pageNumber(value?: string): number {
  if (!value || !/^\d+$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

export function listMetadata(base: Metadata, params: ListParams): Metadata {
  const page = pageNumber(params.page)
  const filtered = !!(params.search || (params.category && params.category !== "الكل") || params.sort)
  const canonical = base.alternates?.canonical
  if (!canonical) return base
  const url = new URL(canonical.toString(), "https://www.elsayedmourad.com")
  if (page > 1) url.searchParams.set("page", String(page))
  const title = page > 1 && typeof base.title === "string" ? `${base.title} - صفحة ${page}` : base.title
  return {
    ...base,
    title,
    alternates: { ...base.alternates, canonical: url.toString() },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
    ...(base.openGraph ? { openGraph: { ...base.openGraph, url: url.toString() } } : {}),
  }
}
