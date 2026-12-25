import { strict as assert } from "node:assert"
import { test } from "node:test"
// Node's built-in TypeScript runner needs the extension.
// @ts-ignore TS5097
import { cleanSeoText, seoDescription, seoTitle } from "../lib/seo/description.ts"
// @ts-ignore TS5097
import { decodePathSegment, contentPath } from "../lib/seo/paths.ts"
// @ts-ignore TS5097
import { listMetadata, pageNumber } from "../lib/seo/list-metadata.ts"
// @ts-ignore TS5097
import { collectById } from "../lib/seo/pagination.ts"
// @ts-ignore TS5097
import { sanitizeContent } from "../lib/seo/sanitize-content.ts"
// @ts-ignore TS5097
import { topicWords, topicScore, topicTitleKey } from "../lib/seo/related.ts"
// @ts-ignore TS5097
import { collectSitemapChunk, sitemapIndex, sitemapUrls } from "../lib/seo/sitemap-xml.ts"
// @ts-ignore TS5097
import { publicImageKey, publicImageOrigin } from "../lib/utils/public-image.ts"
// @ts-ignore TS5097
import { canonicalSameSiteUrl, canonicalSiteOrigin } from "../lib/seo/site-url.ts"
// @ts-ignore TS5097
import { legacyContentPath, legacyRedirectLocation } from "../lib/seo/legacy-url.ts"

test("legacy UUID paths map to one correctly encoded redirect", () => {
  const id = "11111111-1111-4111-8111-111111111111"
  assert.deepEqual(legacyContentPath(`/dars/${id}`), { section: "dars", table: "lessons", id })
  assert.equal(legacyContentPath(`/dars/${id}/extra`), null)
  assert.equal(legacyContentPath(`/api/${id}`), null)
  assert.equal(legacyContentPath(`/__proto__/${id}`), null)
  assert.equal(legacyContentPath("/dars/fiqh"), null)
  assert.equal(legacyRedirectLocation("dars", "درس/فقه?١", "?ref=old"), "/dars/%D8%AF%D8%B1%D8%B3%2F%D9%81%D9%82%D9%87%3F%D9%A1?ref=old")
})

test("canonical origin follows the live host and respects other configured domains", () => {
  assert.equal(canonicalSiteOrigin("https://elsayedmourad.com/path"), "https://www.elsayedmourad.com")
  assert.equal(canonicalSiteOrigin("http://www.elsayedmourad.com/"), "https://www.elsayedmourad.com")
  assert.equal(canonicalSiteOrigin("https://example.com/section"), "https://example.com")
  assert.equal(canonicalSiteOrigin("http://localhost:3000/"), "http://localhost:3000")
  assert.equal(canonicalSiteOrigin("https://user:pass@example.com/"), "https://www.elsayedmourad.com")
  assert.equal(canonicalSiteOrigin("javascript:alert(1)"), "https://www.elsayedmourad.com")
  assert.equal(canonicalSiteOrigin("not a url"), "https://www.elsayedmourad.com")
  const base = "https://www.elsayedmourad.com"
  assert.equal(canonicalSameSiteUrl("https://elsayedmourad.com/articles/example#section", base), `${base}/articles/example`)
  assert.equal(canonicalSameSiteUrl("/khutba/example", base), `${base}/khutba/example`)
  assert.equal(canonicalSameSiteUrl("https://evil.example/", base), null)
  assert.equal(canonicalSameSiteUrl("//evil.example/", base), null)
  assert.equal(canonicalSameSiteUrl("https://user:password@www.elsayedmourad.com/", base), null)
})

test("only proxies this site's public image keys without user-controlled hosts or queries", () => {
  const key = "szQwg5qojbFt12345678"
  assert.equal(publicImageKey(`https://utfs.io/f/${key}`), key)
  assert.equal(publicImageKey(`https://luvoqptxdn.ufs.sh/f/${key}`), key)
  assert.equal(publicImageOrigin(key), `https://luvoqptxdn.ufs.sh/f/${key}`)
  for (const url of [
    `https://utfs.io.evil.example/f/${key}`,
    `https://evil.example@utfs.io/f/${key}`,
    `https://utfs.io/f/${key}?token=private`,
    `http://utfs.io/f/${key}`,
    `https://utfs.io/f/otheraccount12345678`,
    `https://utfs.io/f/${key}/extra`,
  ]) assert.equal(publicImageKey(url), null)
  assert.equal(publicImageOrigin("../../private"), null)
})

test("cleans HTML, entities and scripts without joining adjacent words", () => {
  assert.equal(cleanSeoText("<p>فضل&nbsp;اليتيم</p><p>ثواب &#160; الكافل</p><script>bad()</script>"), "فضل اليتيم ثواب الكافل")
  assert.equal(cleanSeoText("<p>هذا &mdash; مثال &ldquo;واضح&rdquo;</p>"), "هذا — مثال “واضح”")
})

test("skips name-only and short placeholders and retains an editor description", () => {
  const content = "<p>تتناول هذه الخطبة فضل كفالة اليتيم وأثر الإحسان إليه في حياة المجتمع.</p>"
  assert.equal(seoDescription("فضل كفالة اليتيم", "السيد مراد سلامة", content),
    "تتناول هذه الخطبة فضل كفالة اليتيم وأثر الإحسان إليه في حياة المجتمع.")
  assert.equal(seoDescription("العنوان", "وصف كتبه المحرر عن الموضوع وله معنى واضح", content), "وصف كتبه المحرر عن الموضوع وله معنى واضح")
  assert.equal(seoDescription("عنوان", null, "الشيخ السيد مراد سلامة"), undefined)
})

test("shortens longer text at a word boundary without exceeding 160", () => {
  const output = seoDescription("العنوان", "هذه جملة عربية تشرح الموضوع بوضوح ".repeat(12))
  assert.ok(output && output.length <= 160)
  assert.ok(!output.endsWith(" "))
})

test("Arabic paths round-trip and malformed escapes do not throw", () => {
  const slug = "خُطبة-كفالة-اليتيم"
  assert.equal(decodePathSegment(contentPath("khutba", slug, "id").slice(8)), slug)
  assert.equal(decodePathSegment("%zz"), "%zz")
  assert.equal(contentPath("books", null, "123"), "/books/123")
})

test("pagination and filters have appropriate canonical and robots", () => {
  const base = { title: "الخطب", alternates: { canonical: "https://example.com/khutba" } }
  assert.equal(pageNumber("-1"), 1)
  assert.equal(pageNumber("2.3"), 1)
  assert.equal(listMetadata(base, { page: "2" }).alternates?.canonical, "https://example.com/khutba?page=2")
  assert.deepEqual(listMetadata(base, { category: "x" }).robots, { index: false, follow: true })
  assert.deepEqual(seoTitle("موعظة للشيخ السيد مراد سلامة"), { absolute: "موعظة للشيخ السيد مراد سلامة" })
})

test("sitemap pagination handles a lower server cap and failures", async () => {
  const entries = Array.from({ length: 1501 }, (_, i) => ({ id: String(i).padStart(4, "0") }))
  const result = await collectById(async (cursor) => entries.filter((r) => !cursor || r.id > cursor).slice(0, 137))
  assert.equal(result.length, 1501)
  assert.deepEqual(result, entries)
  await assert.rejects(() => collectById(async (cursor) => cursor ? [{ id: cursor }] : [{ id: "a" }]))
  await assert.rejects(() => collectById(async () => { throw new Error("database unavailable") }))
})

test("server-rendered rich content removes active scripts and unsafe attributes", () => {
  const clean = sanitizeContent('<p onclick="alert(1)">نص عربي <b>واضح</b></p><img src="javascript:alert(1)" onerror="alert(2)"><script>alert(3)</script><iframe src="https://evil.invalid"></iframe>')
  assert.ok(clean.includes("نص عربي"))
  assert.ok(clean.includes("<b>واضح</b>"))
  assert.doesNotMatch(clean, /onerror|onclick|javascript:|<script|<iframe/i)
  assert.equal(sanitizeContent('<p>النص</p><img src="/Images/alukah30/space.gif">'), "<p>النص</p>")
  assert.equal(sanitizeContent('<img src="https://www.alukah.net/Images/alukah30/space.gif">'), "")
  assert.match(sanitizeContent('<img src="/other.png" alt="صورة">'), /other\.png/)
  const hostile = sanitizeContent('<svg><script>alert(1)</script></svg><math><mi>x</mi></math><a href="jav&#x61;script:alert(1)" onmouseover="alert(1)">رابط</a><img src="data:text/html,evil" srcset="https://evil.invalid/a" onerror="alert(1)"><p style="color:red;background-image:url(https://evil.invalid);font-size:20px">نص</p>')
  assert.doesNotMatch(hostile, /<svg|<math|<script|javascript:|onmouseover|onerror|srcset|data:text|background-image/i)
  assert.match(hostile, /رابط/)
  assert.match(hostile, /color:red;font-size:20px/)
  assert.match(sanitizeContent('<table><tr><td colspan="2">نص</td></tr></table><a href="https://example.com">رابط</a>'), /colspan="2"/)
})

test("related-content terms exclude boilerplate and query operators", () => {
  const words = topicWords("خطبة كفالة اليتيم للشيخ السيد مراد، %(evil),_")
  assert.deepEqual(words, ["اليتيم", "كفالة"])
  assert.equal(topicScore("حقوق اليتيم وكفالة المحتاج", words), 2)
  assert.ok(words.every((word) => /^[\p{L}\p{N}]+$/u.test(word)))
  assert.deepEqual(topicWords("خطبة الشيخ السيد مراد"), [])
  assert.ok(topicWords("تذكرة المسلم الأواه بأخطاء تقع في الصلاة").includes("الصلاة"))
  assert.ok(!topicWords("تذكرة المسلم الأواه بأخطاء تقع في الصلاة").includes("المسلم"))
  assert.equal(topicTitleKey("خطبة أنا وكافل اليتيم كهاتين في الجنة"),
    topicTitleKey("أنا وكافل اليتيم كهاتين في الجنة للشيخ السيد مراد سلامة"))
})

test("sitemap index splits large archives and escapes XML", () => {
  const xml = sitemapIndex("https://example.com", { sermons: 50001, lessons: 0, books: 1, articles: 0, media: 10000 })
  assert.equal((xml.match(/<sitemap>/g) || []).length, 9)
  assert.match(xml, /sitemap-sermons-5\.xml/)
  assert.doesNotMatch(xml, /sitemap-lessons-/)
  assert.match(sitemapUrls(["https://example.com/a?x=1&y=2"]), /x=1&amp;y=2/)
  assert.throws(() => sitemapUrls(Array(50001).fill("https://example.com/")), /limit/)
})

test("sitemap chunks cover more than two chunks with a low server cap", async () => {
  const all = Array.from({ length: 20002 }, (_, i) => ({ id: String(i).padStart(6, "0") }))
  const read = async (cursor: string | undefined, offset: number, limit: number) => {
    const start = cursor ? all.findIndex((row) => row.id === cursor) + 1 : offset
    return all.slice(start, start + Math.min(limit, 137))
  }
  const chunks = await Promise.all([0, 10000, 20000].map((start) => collectSitemapChunk(start, read)))
  assert.deepEqual(chunks.map((chunk) => chunk.length), [10000, 10000, 2])
  assert.deepEqual(chunks.flat(), all)
  await assert.rejects(() => collectSitemapChunk(0, async () => { throw new Error("database failed") }))
})
