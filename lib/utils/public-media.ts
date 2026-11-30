const B2_PUBLIC_BASE = "https://f005.backblazeb2.com/file/sheikh-sayed-public/"

export function publicB2FileUrl(key: string) {
  return B2_PUBLIC_BASE + key.split("/").map(encodeURIComponent).join("/")
}

export function isPublicB2FileUrl(value: string) {
  return value.startsWith(B2_PUBLIC_BASE + "uploads/")
}

export function publicUploadUrl(value: string) {
  if (value.startsWith("uploads/")) return publicB2FileUrl(value)

  if (value.startsWith("/api/download?")) {
    const params = new URLSearchParams(value.split("?")[1])
    const key = params.get("key")
    if (key?.startsWith("uploads/") && !params.has("download") && !params.has("format")) {
      return publicB2FileUrl(key)
    }
  }
  return value
}
