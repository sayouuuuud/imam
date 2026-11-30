"use server"

import { revalidatePath, updateTag } from "next/cache"
import { HOME_DATA_TAG, PUBLIC_CONTENT_PATHS } from "@/lib/public-cache"
import { hasEditorSession } from "@/lib/supabase/require-editor"

export async function revalidateNavbar() {
  if (!(await hasEditorSession())) return
  updateTag("public-navigation")
  updateTag("site-settings")
  revalidatePath("/", "layout")
}

export async function revalidatePublicContent(section: keyof typeof PUBLIC_CONTENT_PATHS) {
  if (!Object.hasOwn(PUBLIC_CONTENT_PATHS, section) || !(await hasEditorSession())) return false

  if (section !== "about") {
    updateTag(HOME_DATA_TAG)
    revalidatePath("/")
  }
  for (const path of PUBLIC_CONTENT_PATHS[section]) {
    if (path.includes("[")) revalidatePath(path, "page")
    else revalidatePath(path)
  }
  if (section !== "hero" && section !== "about") {
    revalidatePath("/sitemap.xml")
    revalidatePath("/feed.xml")
  }
  return true
}
