const DEFAULT_ORIGIN = "https://www.elsayedmourad.com"

/** Resolve the site's public origin without trusting a request Host header. */
export function canonicalSiteOrigin(value?: string | null): string {
  try {
    const url = new URL(value?.trim() || DEFAULT_ORIGIN)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return DEFAULT_ORIGIN
    // The published apex currently redirects to www. Apply the same identity
    // even when an older site setting or environment variable names the apex.
    if ((url.hostname === "elsayedmourad.com" || url.hostname === "www.elsayedmourad.com") && !url.port) {
      return DEFAULT_ORIGIN
    }
    return url.origin
  } catch {
    return DEFAULT_ORIGIN
  }
}

export const SITE_ORIGIN = canonicalSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL)

/** Canonicalize a same-site URL, rejecting credentials and external hosts. */
export function canonicalSameSiteUrl(value: string, base = SITE_ORIGIN): string | null {
  try {
    const url = new URL(value, `${base}/`)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null
    const origin = canonicalSiteOrigin(url.origin)
    if (origin !== base) return null
    const canonical = new URL(origin)
    url.protocol = canonical.protocol
    url.host = canonical.host
    url.hash = ""
    return url.href
  } catch {
    return null
  }
}
