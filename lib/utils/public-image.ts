const FILE_KEY = /^szQwg5qojbFt[A-Za-z0-9]{8,116}$/
const APP_HOST = "luvoqptxdn.ufs.sh"

/** Only proxy immutable, public files belonging to this UploadThing app. */
export function publicImageKey(src: string): string | null {
  try {
    const url = new URL(src)
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return null
    if (url.hostname !== APP_HOST && url.hostname !== "utfs.io") return null
    const match = /^\/f\/([^/]+)$/.exec(url.pathname)
    return match && FILE_KEY.test(match[1]) ? match[1] : null
  } catch {
    return null
  }
}

export function publicImageOrigin(key: string): string | null {
  return FILE_KEY.test(key) ? `https://${APP_HOST}/f/${key}` : null
}
