import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { IBM_Plex_Sans } from "next/font/google"
import "./portal.css"
import OfflineBanner from "@/components/OfflineBanner"
import NavProgress from "@/components/NavProgress"
import { Suspense } from "react"

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" })

export const metadata: Metadata = {
  title: { default: "GatiHire for employers", template: "%s · GatiHire" },
  description: "Review shortlisted candidates, book interviews and track every hire.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff", colorScheme: "light" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={plex.variable}>
      <body>
        <div className="pt">
          <Suspense fallback={null}><NavProgress /></Suspense>
          <OfflineBanner />
          {children}
        </div>
      </body>
    </html>
  )
}
