import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "الاشتراك",
  alternates: { canonical: "/subscribe" },
  robots: { index: false, follow: true },
}

export default function SubscribeLayout({ children }: { children: React.ReactNode }) {
  return children
}
