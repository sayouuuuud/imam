import Link from "next/link"
import { unstable_cache } from "next/cache"
import { createPublicClient } from "@/lib/supabase/public"
import { contentPath } from "@/lib/seo/paths"
import { topicScore, topicTitleKey, topicWords } from "@/lib/seo/related"

type Kind = "sermons" | "articles" | "books" | "lessons" | "media"
type Item = { id: string; title: string; slug?: string | null }
const categories: { table: Kind; path: string; label: string }[] = [
  { table: "sermons", path: "khutba", label: "خطبة" },
  { table: "articles", path: "articles", label: "مقال" },
  { table: "books", path: "books", label: "كتاب" },
  { table: "lessons", path: "dars", label: "درس" },
  { table: "media", path: "videos", label: "فيديو" },
]

const findRelated = unstable_cache(async (title: string, kind: Kind, id: string) => {
  const words = topicWords(title)
  if (!words.length) return []
  const supabase = createPublicClient()
  const results = await Promise.all(categories.map(async (category) => {
    let query = supabase.from(category.table).select(category.table === "media" ? "id,title" : "id,slug,title")
      .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
      .or(words.map((word) => `title.ilike.%${word}%`).join(","))
      .order("created_at", { ascending: false }).limit(4)
    if (category.table === "media") query = query.eq("type", "video")
    if (category.table === kind) query = query.neq("id", id)
    const { data, error } = await query
    if (error) {
      console.error("Related content lookup failed", category.table, error.message)
      return []
    }
    return ((data || []) as unknown as Item[]).map((item) => ({
      ...item, path: contentPath(category.path, item.slug, item.id), label: category.label,
      score: topicScore(item.title || "", words),
    })).filter((item) => item.score > 0 && topicTitleKey(item.title) !== topicTitleKey(title))
  }))
  return results.flat().sort((a, b) => b.score - a.score).slice(0, 6)
}, ["related-by-title-v2"], { revalidate: 300 })

export async function RelatedByTopic({ title, kind, id }: { title: string; kind: Kind; id: string }) {
  const items = await findRelated(title, kind, id)
  if (!items.length) return null
  return (
    <section className="mt-10 rounded-xl border border-border bg-card p-6" aria-label="محتوى مرتبط">
      <h2 className="mb-4 text-xl font-bold">محتوى مرتبط بالموضوع</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.path}>
            <Link href={item.path} className="text-primary hover:underline">
              <span className="text-muted-foreground">{item.label} — </span>{item.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
