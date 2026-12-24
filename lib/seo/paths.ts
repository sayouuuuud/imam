/** Next may pass percent-encoded segments to dynamic routes. Decode exactly once. */
export function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function contentPath(prefix: string, slug: string | null | undefined, id: string): string {
  return `/${prefix}/${encodeURIComponent(slug || id)}`
}
