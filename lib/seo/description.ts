import { decodeHTML } from "entities"

/** Choose a readable, evidence-based description without changing source content. */
export function cleanSeoText(value: string | null | undefined): string {
  if (!value) return ""
  const withoutHtml = value
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
  return decodeHTML(withoutHtml)
    .replace(/[\s\u200b-\u200f\ufeff]+/g, " ")
    .trim()
}

export function seoDescription(title: string, ...sources: Array<string | null | undefined>): string | undefined {
  const cleanTitle = cleanSeoText(title)
  for (const source of sources) {
    const text = cleanSeoText(source)
    // Reject common placeholders and values that convey no information beyond the title.
    if (text.length < 20 || text === cleanTitle || /^(الشيخ\s+)?السيد مراد سلامة[\s.،-]*$/.test(text)) continue
    if (text.length <= 160) return text
    const cut = text.slice(0, 161)
    const boundary = cut.lastIndexOf(" ")
    return (boundary >= 80 ? cut.slice(0, boundary) : cut.slice(0, 160)).trim()
  }
  return undefined
}

/** The root title template already appends the site name. */
export function seoTitle(title: string): string | { absolute: string } {
  const clean = cleanSeoText(title)
  return clean.includes("السيد مراد") ? { absolute: clean } : clean
}
