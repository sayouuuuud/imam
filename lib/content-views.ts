import { createClient } from "@supabase/supabase-js"
import type { ContentView } from "@/lib/analytics-events"

export async function incrementContentViews(views: ContentView[]) {
  if (!views.length) return []

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!url || !key) return []

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const uniqueViews = new Map(views.map((view) => [JSON.stringify(view), view]))
  return Promise.all(
    [...uniqueViews.values()].map(async ({ table, id }) => {
      try {
        const { error } = await supabase.rpc("increment_views", { p_table: table, p_id: id })
        if (error) console.error("[views] increment_views failed:", error.message)
        return !error
      } catch (error) {
        console.error("[views] increment_views failed:", error)
        return false
      }
    }),
  )
}
