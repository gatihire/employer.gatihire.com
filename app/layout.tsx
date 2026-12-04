import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { IBM_Plex_Sans } from "next/font/google"
import "./portal.css"
import OfflineBanner from "@/components/OfflineBanner"

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" })

export const metadata: Metadata = {
  title: "GatiHire Partners",
  description: "Review the candidates GatiHire has shortlisted for your roles.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff", colorScheme: "light" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={plex.variable}>
      <body>
        <div className="pt">
          <OfflineBanner />
          {children}
        </div>
      </body>
    </html>
  )
}
