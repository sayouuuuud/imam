export const HOME_DATA_TAG = "home-page-data"

export const PUBLIC_CONTENT_PATHS = {
  articles: ["/articles", "/articles/[id]"],
  books: ["/books", "/books/[slug]"],
  lessons: ["/dars", "/dars/all", "/dars/[slug]", "/dars/fiqh", "/dars/seerah"],
  sermons: ["/khutba", "/khutba/[slug]", "/sermons"],
  videos: ["/videos", "/videos/[id]"],
  hero: [],
  about: ["/about", "/about/modern"],
} as const
