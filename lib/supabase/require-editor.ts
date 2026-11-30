import { createClient } from "@/lib/supabase/server"

// The CMS uses Supabase sign-in for its editors; there is no public account
// registration flow in the app. Check the same session on the server.
export async function hasEditorSession() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user || user.is_anonymous) return false

  // Optional for projects that share Supabase Auth with non-editors.
  const allowed = process.env.CMS_EDITOR_EMAILS?.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean)
  return !allowed?.length || (!!user.email && allowed.includes(user.email.toLowerCase()))
}
