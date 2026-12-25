const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const tables = { articles: "articles", books: "books", dars: "lessons", khutba: "sermons" } as const

export function legacyContentPath(pathname: string): { section: keyof typeof tables; table: typeof tables[keyof typeof tables]; id: string } | null {
  const parts = pathname.split("/")
  if (parts.length !== 3 || !Object.prototype.hasOwnProperty.call(tables, parts[1]) || !UUID.test(parts[2])) return null
  const section = parts[1] as keyof typeof tables
  return { section, table: tables[section], id: parts[2] }
}

export function legacyRedirectLocation(section: string, slug: string, search = ""): string {
  return `/${section}/${encodeURIComponent(slug)}${search}`
}
