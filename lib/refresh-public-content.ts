import { revalidatePublicContent } from "@/app/actions/revalidate"
import type { PUBLIC_CONTENT_PATHS } from "@/lib/public-cache"

export async function refreshPublicContent(section: keyof typeof PUBLIC_CONTENT_PATHS) {
  try {
    if (!(await revalidatePublicContent(section))) {
      console.warn("Content was saved, but the public cache could not be refreshed.")
    }
  } catch (error) {
    // The data mutation already succeeded. Keep the editor usable; the timed
    // revalidation will still pick up the edit.
    console.warn("Could not refresh the public cache:", error)
  }
}
