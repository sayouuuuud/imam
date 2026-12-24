import { cleanSeoText, seoDescription } from "./description"

const PLACEHOLDERS = new Set(["no description available", "الوصف", "-", "لا يوجد وصف"])

export function cleanVideoDescription(raw?: string | null): string {
  const text = cleanSeoText(raw)
  return PLACEHOLDERS.has(text.toLowerCase()) ? "" : text
}

export function videoDescription(video: {
  title: string
  description?: string | null
  duration?: string | null
}, categoryName?: string | null, validDuration = false): string {
  const existing = cleanVideoDescription(video.description)
  if (existing.length >= 50) return existing
  const parts = [`مقطع مرئي بعنوان «${cleanSeoText(video.title)}»`]
  if (categoryName) parts.push(`ضمن قسم ${cleanSeoText(categoryName)}`)
  let text = parts.join("، ")
  if (video.duration && validDuration) text += ` ومدته ${video.duration}`
  text += "."
  if (existing) text += ` ${existing}.`
  return text
}

export function videoMetaDescription(video: {
  title: string
  description?: string | null
  duration?: string | null
}, categoryName?: string | null, validDuration = false): string | undefined {
  const title = cleanSeoText(video.title)
  const description = videoDescription(video, categoryName, validDuration)
  // Several imported videos share a generic description. Include the actual
  // video title so the snippet retains an identifiable subject.
  return seoDescription(title, description.includes(title) ? description : `${title} — ${description}`)
}
