import DOMPurify from "isomorphic-dompurify"

export function sanitizeContent(html: string): string {
  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "iframe", "form"],
    FORBID_ATTR: ["srcset"],
  })
  // Legacy imported markup contains a missing 1px layout spacer; it is not
  // content and otherwise produces a broken local image request on 237 sermons.
  return clean.replace(/<img\b[^>]*\bsrc=["'](?:https?:\/\/(?:www\.)?alukah\.net)?\/Images\/alukah30\/space\.gif["'][^>]*>/gi, "")
}
