import { revalidatePath, revalidateTag } from "next/cache"
import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { HOME_DATA_TAG } from "@/lib/public-cache"
import { hasEditorSession } from "@/lib/supabase/require-editor"

const defaultPaths = ["/", "/about", "/khutba", "/dars", "/articles", "/books", "/videos", "/schedule", "/projects", "/contact", "/search", "/dars/fiqh", "/dars/seerah", "/sermons"]
const seoPaths = ["/sitemap.xml", "/robots.txt"]
const defaultTags = ["seo-settings", "site-settings"] as const
const path = z.string().max(512).regex(/^\/(?!\/)[^?#\[\]\\\s]*$/u).refine((value) => {
  try {
    return decodeURIComponent(value).length < 1024
  } catch {
    return false
  }
})
const bodySchema = z.object({
  path: path.optional(),
  paths: z.array(path).max(30).optional(),
  tags: z.array(z.enum(defaultTags)).max(defaultTags.length).optional(),
})

export async function POST(request: NextRequest) {
  if (!(await hasEditorSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: "Invalid cache targets" }, { status: 400 })
  }

  const { path, paths, tags } = body.data
  const requestedPaths = paths?.length ? paths : path ? [path] : tags?.length ? [] : defaultPaths
  const targetPaths = [...new Set([...requestedPaths, ...seoPaths])]
  const targetTags = new Set<string>(tags?.length ? tags : defaultTags)
  if (requestedPaths.includes("/")) targetTags.add(HOME_DATA_TAG)

  for (const tag of targetTags) revalidateTag(tag, { expire: 0 })
  for (const target of targetPaths) revalidatePath(target)

  return NextResponse.json({ success: true, paths: targetPaths, tags: [...targetTags] })
}
