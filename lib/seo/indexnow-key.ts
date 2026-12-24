import { createHash } from "node:crypto"

export function indexNowKey(): string {
  const configured = process.env.INDEXNOW_KEY
  if (configured && /^[a-f0-9]{8,128}$/i.test(configured)) return configured
  // Public ownership token, not a secret. Derive a stable value without
  // needing an anonymous database write or per-instance random fallback.
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://elsayedmourad.com").origin
  return createHash("sha256").update(`imam-indexnow-v1:${origin}`).digest("hex").slice(0, 32)
}
