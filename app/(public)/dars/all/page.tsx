import Link from "next/link"
import { notFound } from "next/navigation"
import { createPublicClient } from "@/lib/supabase/public"
import { buildPageMetadata } from "@/lib/seo/page-metadata"
import { listMetadata, pageNumber } from "@/lib/seo/list-metadata"
import { contentPath } from "@/lib/seo/paths"
import { seoDescription } from "@/lib/seo/description"
import { generateItemListSchema } from "@/lib/schema-generator"
import { JsonLd } from "@/components/json-ld"

type Props = { searchParams: Promise<{ page?: string }> }
const PAGE_SIZE = 30

export async function generateMetadata({ searchParams }: Props) {
  const base = await buildPageMetadata("/dars/all", {
    title: "أرشيف الدروس العلمية",
    description: "تصفح أرشيف الدروس العلمية في الفقه والسيرة وغيرها من الدروس المنشورة.",
  })
  return listMetadata(base, await searchParams)
}

export default async function AllLessons({ searchParams }: Props) {
  const page = pageNumber((await searchParams).page)
  const start = (page - 1) * PAGE_SIZE
  const supabase = createPublicClient()
  const { data, count, error } = await supabase.from("lessons")
    .select("id, slug, title, description, created_at", { count: "exact" })
    .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
    .order("created_at", { ascending: false }).order("id", { ascending: true })
    .range(start, start + PAGE_SIZE - 1)
  if (error) throw new Error("Failed to load lessons")
  const lessons = data || []
  const totalPages = Math.ceil((count || 0) / PAGE_SIZE)
  if (page > 1 && page > totalPages) notFound()
  return (
    <main className="min-h-screen bg-background py-12">
      <div className="mx-auto max-w-5xl px-4">
        <nav className="mb-6 text-sm"><Link href="/dars">الدروس العلمية</Link></nav>
        <h1 className="mb-4 text-3xl font-bold">أرشيف الدروس العلمية{page > 1 ? ` — صفحة ${page}` : ""}</h1>
        <p className="mb-8 text-muted-foreground">تصفح الدروس المنشورة في جميع الأقسام.</p>
        <JsonLd schema={await generateItemListSchema("أرشيف الدروس العلمية", page > 1 ? `/dars/all?page=${page}` : "/dars/all", "الدروس العلمية المنشورة",
          lessons.map((lesson) => ({ id: lesson.id, title: lesson.title, url: contentPath("dars", lesson.slug, lesson.id) })))} />
        {lessons.length === 0 ? <p>لا توجد دروس في هذه الصفحة.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="rounded-xl border border-border bg-card p-5">
                <Link className="font-bold text-primary hover:underline" href={contentPath("dars", lesson.slug, lesson.id)}>{lesson.title}</Link>
                {seoDescription(lesson.title, lesson.description) && <p className="mt-2 text-sm text-muted-foreground">{seoDescription(lesson.title, lesson.description)}</p>}
              </li>
            ))}
          </ul>
        )}
        <nav aria-label="صفحات الأرشيف" className="mt-8 flex gap-6">
          {page > 1 && <Link href={page === 2 ? "/dars/all" : `/dars/all?page=${page - 1}`}>الصفحة السابقة</Link>}
          {page < totalPages && <Link href={`/dars/all?page=${page + 1}`}>الصفحة التالية</Link>}
        </nav>
      </div>
    </main>
  )
}
