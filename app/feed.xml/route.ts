import { createPublicClient } from "@/lib/supabase/public"
import { cleanSeoText, seoDescription } from "@/lib/seo/description"
import { contentPath } from "@/lib/seo/paths"
import { SITE_ORIGIN } from "@/lib/seo/site-url"

// Refresh periodically even when edits happen outside the CMS.
export const revalidate = 300

// Preserve established GUIDs while updating the links to the canonical host.
const GUID_BASE = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://elsayedmourad.com"
).replace(/\/$/, "")
const SITE_URL = SITE_ORIGIN

function escapeXml(str: string): string {
  if (!str) return ""
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * Unified RSS 2.0 feed covering articles, خطب, and دروس.
 *
 * Why this matters for SEO:
 *  - Gives search engines and aggregators a lightweight freshness signal
 *    independent of sitemap cache.
 *  - Enables <link rel="alternate" type="application/rss+xml"> autodiscovery
 *    which Google News and Arabic content aggregators use.
 *  - Bing / Yandex pick up new items via feed polling in addition to
 *    IndexNow submissions.
 */
export async function GET() {
  const supabase = createPublicClient()

  try {
    const [articles, sermons, lessons] = await Promise.all([
      supabase
        .from("articles")
        .select("id, slug, title, content, excerpt, seo_description, created_at, author")
        .eq("publish_status", "published")
        .or("is_active.is.null,is_active.eq.true")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("sermons")
        .select("id, slug, title, description, seo_description, content, transcript, created_at")
        .eq("publish_status", "published")
        .or("is_active.is.null,is_active.eq.true")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("lessons")
        .select("id, slug, title, description, content, created_at")
        .eq("publish_status", "published")
        .or("is_active.is.null,is_active.eq.true")
        .order("created_at", { ascending: false })
        .limit(20),
    ])
    if (articles.error || sermons.error || lessons.error) {
      throw new Error("Unable to load a complete RSS feed")
    }

    type FeedItem = {
      title: string
      url: string
      guid: string
      description: string
      pubDate: string
      category: string
      author?: string
    }

    const items: FeedItem[] = []

    articles.data?.forEach((a) => {
      const date = new Date(a.created_at)
      if (Number.isNaN(date.getTime())) return
      items.push({
        title: a.title,
        url: `${SITE_URL}${contentPath("articles", a.slug, a.id)}`,
        guid: `${GUID_BASE}/articles/${a.slug || a.id}`,
        description: seoDescription(a.title, a.seo_description, a.excerpt, a.content) || "",
        pubDate: date.toUTCString(),
        category: "مقالات",
        author: a.author || undefined,
      })
    })

    sermons.data?.forEach((s) => {
      const date = new Date(s.created_at)
      if (Number.isNaN(date.getTime())) return
      items.push({
        title: s.title,
        url: `${SITE_URL}${contentPath("khutba", s.slug, s.id)}`,
        guid: `${GUID_BASE}/khutba/${s.slug || s.id}`,
        description: seoDescription(s.title, s.seo_description, s.description, s.content, s.transcript) || "",
        pubDate: date.toUTCString(),
        category: "خطب",
      })
    })

    lessons.data?.forEach((l) => {
      const date = new Date(l.created_at)
      if (Number.isNaN(date.getTime())) return
      items.push({
        title: l.title,
        url: `${SITE_URL}${contentPath("dars", l.slug, l.id)}`,
        guid: `${GUID_BASE}/dars/${l.slug || l.id}`,
        description: seoDescription(l.title, l.description, l.content) || "",
        pubDate: date.toUTCString(),
        category: "دروس",
      })
    })

    // Newest first across all categories, cap at 50.
    items.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime())
    const latest = items.slice(0, 50)

    const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>الشيخ السيد مراد سلامة — أحدث المحتوى</title>
    <link>${SITE_URL}</link>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
    <description>أحدث الخطب والدروس والمقالات من الموقع الرسمي للشيخ السيد مراد سلامة</description>
    <language>ar</language>
    ${latest[0] ? `<lastBuildDate>${latest[0].pubDate}</lastBuildDate>` : ""}
    <ttl>60</ttl>
${latest
  .map(
    (i) => `    <item>
      <title>${escapeXml(cleanSeoText(i.title))}</title>
      <link>${escapeXml(i.url)}</link>
      <guid isPermaLink="true">${escapeXml(i.guid)}</guid>
      <description>${escapeXml(i.description)}</description>
      <category>${escapeXml(i.category)}</category>
      ${i.author ? `<dc:creator>${escapeXml(i.author)}</dc:creator>` : ""}
      <pubDate>${i.pubDate}</pubDate>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control":
          "public, max-age=0, s-maxage=300, stale-while-revalidate=60",
      },
    })
  } catch (err) {
    console.error("[v0] RSS feed generation error:", err)
    return new Response("Feed temporarily unavailable", { status: 503 })
  }
}
