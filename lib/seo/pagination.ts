/** Read until an empty page; a service may impose a limit below our request. */
export async function collectById<T extends { id: string }>(
  getPage: (after: string | undefined) => Promise<T[]>,
): Promise<T[]> {
  const result: T[] = []
  let after: string | undefined
  for (;;) {
    const page = await getPage(after)
    if (!page.length) return result
    for (const row of page) {
      if (!row.id || (after && row.id <= after)) throw new Error("Pagination cursor did not advance")
      result.push(row)
      after = row.id
    }
  }
}
