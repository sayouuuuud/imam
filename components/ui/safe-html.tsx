"use client"

import DOMPurify from "dompurify"
import { useEffect, useState } from "react"
import { parseRichTextJSON } from "@/lib/rich-text"

interface SafeHtmlProps {
  html: string | null | undefined
  className?: string
  as?: "div" | "p" | "span"
}


export function SafeHtml({ html, className="", as: Tag = "div" }: SafeHtmlProps) {
  const [sanitizedHtml, setSanitizedHtml] = useState<string>("")

  useEffect(() => {
    if (!html) {
      setSanitizedHtml("")
      return
    }

    // First, try to parse as JSON Rich Text
    const parsedHtml = parseRichTextJSON(html)

    // Add some basic CSS for better rendering
    const styledHtml = `
      <style>
        .prose-content {
          font-family: 'Noto Naskh Arabic', serif;
          font-size: 20px;
          line-height: 2;
          direction: rtl;
        }
        .prose-content h2, .prose-content h3, .prose-content h4 {
          margin-top: 2rem;
          margin-bottom: 1rem;
          font-weight: bold;
        }
        .prose-content p {
          margin-bottom: 1rem;
          line-height: 1.7;
        }
        .prose-content ul, .prose-content ol {
          margin-bottom: 1rem;
          padding-right: 1.5rem;
        }
        .prose-content li {
          margin-bottom: 0.5rem;
        }
        .prose-content blockquote {
          border-right: 4px solid hsl(var(--primary));
          padding-right: 1rem;
          margin: 1.5rem 0;
          font-style: italic;
          color: hsl(var(--muted-foreground));
        }
        .prose-content code {
          background: hsl(var(--muted));
          padding: 0.125rem 0.25rem;
          border-radius: 0.25rem;
          font-family: 'JetBrains Mono', 'Fira Code', monospace;
          font-size: 0.875em;
        }
        .prose-content pre {
          background: hsl(var(--muted));
          padding: 1rem;
          border-radius: 0.5rem;
          overflow-x: auto;
          margin: 1.5rem 0;
        }
        .prose-content pre code {
          background: none;
          padding: 0;
        }
        .prose-content img {
          max-width: 100%;
          height: auto;
          border-radius: 0.5rem;
          margin: 1.5rem 0;
        }
        .prose-content hr {
          border: none;
          border-top: 1px solid hsl(var(--border));
          margin: 2rem 0;
        }
        .prose-content a {
          color: hsl(var(--primary));
          text-decoration: underline;
        }
        .prose-content a:hover {
          color: hsl(var(--primary));
          opacity: 0.8;
        }

        /* Print styles */
        @media print {
          .prose-content {
            color: black !important;
            line-height: 1.6 !important;
          }
          .prose-content h2, .prose-content h3, .prose-content h4 {
            color: black !important;
            page-break-after: avoid;
          }
          .prose-content p {
            orphans: 3;
            widows: 3;
          }
          .prose-content blockquote {
            border-color: #666 !important;
            color: #333 !important;
          }
          .prose-content code {
            background: #f5f5f5 !important;
            color: #333 !important;
          }
        }
      </style>
<div class="prose-content">
        ${parsedHtml}
      </div>
    `

    // Then sanitize the HTML
    if (typeof window !== "undefined") {
      try {
        const cleanHtml = DOMPurify.sanitize(styledHtml, {
          ADD_TAGS: ["iframe", "style"],
          ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "scrolling", "target"],
          ALLOWED_TAGS: [
            "style",
            "iframe",
            "span",
            "strong",
            "em",
            "u",
            "s",
            "code",
            "pre",
            "blockquote",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            "p",
            "br",
            "hr",
            "ul",
            "ol",
            "li",
            "a",
            "img",
            "div",
            "section",
            "article",
            "header",
            "footer",
            "main",
            "aside",
            "nav",
            "figure",
            "figcaption",
            "table",
            "thead",
            "tbody",
            "tr",
            "th",
            "td"
          ],
          ALLOWED_ATTR: [
            "style",
            "href",
            "target",
            "rel",
            "src",
            "alt",
            "allow",
            "allowfullscreen",
            "frameborder",
            "scrolling",
            "class",
            "id",
            "title",
            "dir",
            "lang"
          ]
        })
        DOMPurify.removeHook('afterSanitizeAttributes')
        setSanitizedHtml(cleanHtml)
      } catch (error) {
        console.warn('DOMPurify failed, using basic HTML:', error)
        setSanitizedHtml(styledHtml)
      }
    } else {
      // Server-side: basic HTML sanitization
      const basicSanitized = styledHtml
        .replace(/<script[^>]*>.*?<\/script>/gi, '') // Remove scripts
        .replace(/<style[^>]*>.*?<\/style>/gi, '') // Remove styles temporarily
        .replace(/javascript:/gi, '') // Remove javascript: URLs
        .replace(/on\w+="[^"]*"/gi, '') // Remove event handlers
      setSanitizedHtml(basicSanitized)
    }
  }, [html])

  if (!sanitizedHtml) return null

  return <Tag className={`prose prose-lg max-w-none ${className}`}
dangerouslySetInnerHTML = {{ __html: sanitizedHtml }} />
}
