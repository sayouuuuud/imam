import { PublicImage } from "@/components/ui/public-image"
import { publicUploadUrl } from "@/lib/utils/public-media"
import { createPublicClient } from "@/lib/supabase/public"
import Link from "next/link"
import { permanentRedirect, notFound } from "next/navigation"
import { ChevronLeft, CalendarDays, Play } from "lucide-react"

// UUIDs never match this pattern. If `params.id` looks like a UUID AND a slug
// exists on the row, we 301 to the slug URL. Otherwise the page serves as-is.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
import { ServerRichContent } from "@/components/ui/server-rich-content"
import { BookCoverImage } from "@/components/book-cover-image"
import { SheikhProfileCard } from "@/components/sheikh-profile-card"
import { NewsletterCard } from "@/components/newsletter-card"
import { ArticleInteractions } from "@/components/articles/article-interactions"
import { ViewTracker } from "@/components/view-tracker"
import { stripHtml } from "@/lib/utils/strip-html"
import { getArticleOgImage } from "@/lib/utils/og-images"
import { Metadata } from "next"
import { JsonLd } from "@/components/json-ld"
import { RelatedByTopic } from "@/components/related-by-topic"
import { generateArticleSchema, generateBreadcrumbSchema } from "@/lib/schema-generator"
import { seoDescription, seoTitle } from "@/lib/seo/description"
import { decodePathSegment } from "@/lib/seo/paths"

interface PageProps {
  params: Promise<{ id: string }>
}

// Revalidate the cached page at most once an hour instead of rendering (and
// hitting Supabase) on every request.
export const revalidate = 300

export async function generateStaticParams() {
  const supabase = createPublicClient()
  const { data } = await supabase
    .from("articles")
    .select("slug")
    .eq("publish_status", "published")
    .or("is_active.is.null,is_active.eq.true")
    .not("slug", "is", null)
    .order("created_at", { ascending: false })
    .limit(100)

  return (data || []).filter((a) => a.slug).map((a) => ({ id: a.slug as string }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: rawId } = await params
  const id = decodePathSegment(rawId)
  const supabase = createPublicClient()

  // Look up by slug first, then UUID. Either way we always emit the slug
  // in the canonical URL so Google indexes one URL per article.
  const isUuid = UUID_RE.test(id)
  const metaQuery = isUuid
    ? supabase.from("articles").select("title, content, excerpt, seo_description, thumbnail, featured_image, slug").eq("id", id)
    : supabase.from("articles").select("title, content, excerpt, seo_description, thumbnail, featured_image, slug").eq("slug", id)
  const { data: article, error } = await metaQuery.eq("publish_status", "published").or("is_active.is.null,is_active.eq.true").maybeSingle()
  if (error) throw new Error("Unable to load article metadata")

  if (!article) return { title: "المقال غير موجود", robots: { index: false, follow: false } }

  const ogImage = getArticleOgImage(article)
  const description = seoDescription(article.title, article.seo_description, article.excerpt, article.content)

  const canonicalPath = `/articles/${article.slug ? encodeURI(article.slug) : id}`

  return {
    title: seoTitle(article.title),
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: article.title,
      description,
      images: [ogImage],
      type: "article",
      url: canonicalPath,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
      images: [ogImage.url],
    },
  }
}

// Helper functions (Server Side)
function getPrimaryImageUrl(thumbnail: string | null, featuredImage: string | null): string | null {
  const isFeaturedPlaceholder = !featuredImage || featuredImage.includes('placeholder')
  const isThumbnailPlaceholder = !thumbnail || thumbnail.includes('placeholder')

  if (!isFeaturedPlaceholder) {
    return featuredImage?.startsWith('uploads/') ? publicUploadUrl(featuredImage) : featuredImage || null
  } else if (!isThumbnailPlaceholder) {
    return thumbnail?.startsWith('uploads/') ? publicUploadUrl(thumbnail) : thumbnail || null
  } else {
    return null
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

function processImageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  return url.startsWith('uploads/') ? publicUploadUrl(url) : url
}

export default async function ArticleDetailPage({ params }: PageProps) {
  const { id: rawId } = await params
  const id = decodePathSegment(rawId)
  const supabase = createPublicClient()

  // If the URL uses a UUID but the article has a slug, permanently redirect
  // to the slug URL. Saves Google's crawl budget and prevents duplicate
  // indexing of the same article under two URLs.
  if (UUID_RE.test(id)) {
    const { data: slugRow, error } = await supabase
      .from("articles")
      .select("slug")
      .eq("id", id)
      .eq("publish_status", "published")
      .or("is_active.is.null,is_active.eq.true")
      .maybeSingle()
    if (error) throw new Error("Unable to resolve article URL")
    if (slugRow?.slug) {
      // 308 (permanent) instead of the default 307 so Google consolidates
      // link equity onto the slug URL.
      permanentRedirect(`/articles/${encodeURI(slugRow.slug)}`)
    }
  }

  // Parallel data fetching — look up by slug first, then fall back to id so
  // both URL shapes keep working while legacy links still resolve.
  const articleQuery = UUID_RE.test(id)
    ? supabase.from("articles").select("*").eq("id", id).eq("publish_status", "published").or("is_active.is.null,is_active.eq.true").maybeSingle()
    : supabase.from("articles").select("*").eq("slug", id).eq("publish_status", "published").or("is_active.is.null,is_active.eq.true").maybeSingle()

  const articleResponse = await articleQuery
  if (articleResponse.error) throw new Error("Unable to load article")

  const article = articleResponse.data

  if (!article) {
    notFound()
  }

  let relatedQuery = supabase.from("articles")
    .select("id, slug, title, author, featured_image, created_at")
    .eq("publish_status", "published").or("is_active.is.null,is_active.eq.true")
    .neq("id", article.id).order("created_at", { ascending: false }).limit(3)
  if (article.category_id) relatedQuery = relatedQuery.eq("category_id", article.category_id)
  const { data: relatedArticlesData } = await relatedQuery
  const relatedArticles = relatedArticlesData || []

  // Process Images
  const primaryImageUrl = getPrimaryImageUrl(article.thumbnail, article.featured_image)

  const articleSchema = await generateArticleSchema({
    title: article.title,
    description: seoDescription(article.title, article.seo_description, article.excerpt, article.content),
    // Pass the full content so the schema generator can compute wordCount
    // and articleBody — both help Google classify this as long-form content.
    content: article.content || undefined,
    url: `/articles/${article.slug || article.id}`,
    image: primaryImageUrl || undefined,
    datePublished: article.created_at,
    dateModified: article.updated_at || article.created_at,
    tags: article.tags || undefined,
    authorName: article.author || undefined,
  })

  const breadcrumbSchema = await generateBreadcrumbSchema([
    { name: 'الرئيسية', item: '/' },
    { name: 'المقالات', item: '/articles' },
    { name: article.title, item: `/articles/${article.slug || article.id}` },
  ])

  return (
    <div className="min-h-screen bg-[#fdfbf7] dark:bg-background bg-pattern text-foreground antialiased transition-colors duration-300">
      <div className="container mx-auto px-0 md:px-4 lg:px-8 py-10 min-h-screen">
        <JsonLd schema={[articleSchema, breadcrumbSchema]} />
        <ViewTracker table="articles" id={article.id} />
        <style>{`
          @media print {
            body * { visibility: hidden; }
            #article-content, #article-content * { visibility: visible; }
            #article-content {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              color: #000000 !important;
            }
            #article-content * {
              color: #000000 !important;
              background: #ffffff !important;
            }
            #article-content h1, #article-content h2, #article-content h3,
            #article-content h4, #article-content h5, #article-content h6 {
              color: #000000 !important;
            }
            #article-content p, #article-content span, #article-content div {
              color: #000000 !important;
            }
            .no-print, header, footer, .lg\\:col-span-4 { display: none !important; }
          }
        `}</style>

        <nav className="px-4 md:px-0 flex items-center text-sm text-gray-500 dark:text-gray-400 mb-8 overflow-x-auto whitespace-nowrap [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <Link href="/" className="hover:text-primary dark:hover:text-secondary">الرئيسية</Link>
          <ChevronLeft className="h-4 w-4 mx-2 text-gray-400" />
          <Link href="/articles" className="hover:text-primary dark:hover:text-secondary">المقالات</Link>
          <ChevronLeft className="h-4 w-4 mx-2 text-gray-400" />
          <span className="text-primary dark:text-secondary font-medium">{article.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-0 md:space-y-8">
            {primaryImageUrl && (
              <div className="px-4 md:px-0 mb-8">
                <div className="rounded-2xl overflow-hidden shadow-lg">
                  <PublicImage
                    src={primaryImageUrl}
                    alt={article.title}
                    className="w-full h-96 object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
            )}

            <div className="bg-card rounded-none md:rounded-2xl p-6 md:p-8 border-b md:border border-border shadow-none md:shadow-sm relative overflow-hidden">
              <span className="material-icons-outlined absolute -left-10 -top-10 text-9xl text-gray-50 dark:text-gray-800/30 opacity-50 transform rotate-12">article</span>
              <div className="relative z-10">
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="px-3 py-1 text-xs rounded-full font-medium border" style={{backgroundColor: '#fdf4dc', color: '#b58842', borderColor: '#d4af37'}}>مقالة</span>
                  <span className="px-3 py-1 bg-muted text-muted-foreground text-xs rounded-full flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" />
                    {formatDate(article.created_at)}
                  </span>
                </div>
                <h1 className="text-3xl md:text-4xl font-bold font-display text-foreground mb-6 leading-tight">
                  {article.title}
                </h1>
                <div className="flex items-center gap-4 mb-6">
                  <span className="text-muted-foreground text-sm">بقلم: {article.author}</span>
                </div>

                {/* Interactions Client Component */}
                <ArticleInteractions articleTitle={article.title} />

              </div>
            </div>

            <article
              id="article-content"
              className="prose prose-lg dark:prose-invert prose-headings:font-display prose-p:font-body prose-p:text-foreground max-w-none bg-card p-6 md:p-12 rounded-none md:rounded-2xl border-0 md:border border-border shadow-none md:shadow-sm"
            >
              <ServerRichContent html={article.content} />
            </article>

            {article.tags && article.tags.length > 0 && (
              <div className="px-4 md:px-0 flex flex-wrap gap-2">
                {article.tags.map((tag: string, index: number) => (
                  <a key={index} className="px-4 py-2 bg-muted hover:bg-accent text-muted-foreground hover:text-accent-foreground rounded-lg text-sm transition-colors border border-border" href="#">
                    #{tag}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 px-4 lg:px-0 space-y-8 lg:sticky lg:bottom-8 lg:self-end">
            <SheikhProfileCard />

            {relatedArticles.length > 0 && (
              <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-lg text-card-foreground flex items-center gap-2">
                    <span className="w-1 h-6 bg-primary rounded-full"></span>
                    مقالات ذات صلة
                  </h3>
                </div>
                <div className="space-y-4">
                  {relatedArticles.map((relatedArticle: any) => (
                    <Link
                      key={relatedArticle.id}
                      href={`/articles/${relatedArticle.slug ? encodeURI(relatedArticle.slug) : relatedArticle.id}`}
                      className="group block"
                    >
                      <div className="flex gap-4 items-start">
                        <div className="w-20 h-20 rounded-lg bg-muted shrink-0 overflow-hidden relative">
                          <div className="absolute inset-0 bg-primary/20 group-hover:bg-primary/40 transition-colors flex items-center justify-center">
                            <Play className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <BookCoverImage
                            coverImagePath={processImageUrl(relatedArticle.featured_image)}
                            title={relatedArticle.title}
                            variant="card"
                          />
                        </div>
                        <div>
                          <h4 className="font-bold text-card-foreground group-hover:text-primary transition-colors text-sm leading-snug mb-1">
                            {relatedArticle.title}
                          </h4>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <span className="material-icons-outlined text-sm">person</span>
                            {relatedArticle.author}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
                <Link href="/articles" className="block text-center text-primary dark:text-secondary text-sm font-bold mt-6 hover:underline">
                  عرض المزيد من المقالات
                </Link>
              </div>
            )}

            <RelatedByTopic title={article.title} kind="articles" id={article.id} />
            <NewsletterCard />
          </div>
        </div>
      </div>
    </div>
  )
}
