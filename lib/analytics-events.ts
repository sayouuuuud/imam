import { z } from "zod"

export const ANALYTICS_BATCH_LIMIT = 20
export const contentViewSchema = z.object({
  table: z.enum(["sermons", "articles", "books", "lessons", "media"]),
  id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
})

export type ContentView = z.infer<typeof contentViewSchema>

export const pageVisitSchema = z.object({
  page_path: z.string().min(1).max(2048).startsWith("/").refine((path) => !path.startsWith("//")),
  visitor_id: z.string().min(1).max(128),
  device_type: z.string().max(24).optional(),
  browser: z.string().max(64).optional(),
  os: z.string().max(64).optional(),
  user_agent: z.string().max(512).optional(),
  referrer: z.string().max(2048).nullish(),
})

export type PageVisit = z.infer<typeof pageVisitSchema>

export const analyticsBodySchema = z.object({
  visits: z.array(pageVisitSchema).max(ANALYTICS_BATCH_LIMIT),
  contentViews: z.array(contentViewSchema).max(ANALYTICS_BATCH_LIMIT),
}).or(pageVisitSchema.transform((visit) => ({ visits: [visit], contentViews: [] })))
