import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Manrope, JetBrains_Mono } from "next/font/google"
import "./portal.css"
import OfflineBanner from "@/components/OfflineBanner"

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" })
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" })

export const metadata: Metadata = {
  title: "GatiHire Partners",
  description: "Review the candidates GatiHire has shortlisted for your roles.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f9f8f6" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${mono.variable}`}>
      <body>
        <div className="pt">
          <OfflineBanner />
          {children}
        </div>
      </body>
    </html>
  )
}
