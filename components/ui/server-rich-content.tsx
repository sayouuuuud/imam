import { parseRichTextJSON } from "@/lib/rich-text"
import { sanitizeContent } from "@/lib/seo/sanitize-content"

/**
 * Render public long-form content in the initial HTML. Never fall back to
 * unsanitized content if sanitization fails.
 */
export function ServerRichContent({ html, className = "" }: {
  html: string | null | undefined
  className?: string
}) {
  if (!html) return null
  const sanitized = sanitizeContent(parseRichTextJSON(html))
  return (
    <div
      className={`prose prose-lg max-w-none leading-loose ${className}`}
      dir="rtl"
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  )
}
