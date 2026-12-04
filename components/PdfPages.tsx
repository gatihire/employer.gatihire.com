"use client"

import { useEffect, useRef, useState } from "react"

/** Renders every page of a same-origin PDF with pdf.js (works on phones too). */
export default function PdfPages({ src, onError }: { src: string; onError: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<"loading" | "ready">("loading")
  useEffect(() => {
    let cancelled = false
    let doc: any = null
    ;(async () => {
      try {
        const pdfjs: any = await import("pdfjs-dist")
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"
        doc = await pdfjs.getDocument({ url: src, withCredentials: true }).promise
        const host = ref.current
        if (!host || cancelled) return
        host.innerHTML = ""
        const width = Math.min(host.clientWidth - 32, 860)
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        for (let i = 1; i <= Math.min(doc.numPages, 20); i++) {
          const page = await doc.getPage(i)
          if (cancelled) return
          const base = page.getViewport({ scale: 1 })
          const vp = page.getViewport({ scale: (width / base.width) * ratio })
          const canvas = document.createElement("canvas")
          canvas.width = vp.width
          canvas.height = vp.height
          canvas.style.width = `${vp.width / ratio}px`
          canvas.style.height = `${vp.height / ratio}px`
          canvas.setAttribute("aria-label", `Page ${i}`)
          host.appendChild(canvas)
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise
          if (i === 1) setState("ready")
        }
      } catch {
        if (!cancelled) onError()
      }
    })()
    return () => { cancelled = true; try { doc?.destroy() } catch {} }
  }, [src, onError])
  return (
    <div className="pt-resume-doc">
      {state === "loading" ? <div className="pt-skel" style={{ maxWidth: 780, height: 900, margin: "0 auto" }} /> : null}
      <div ref={ref} className="pt-pdf" />
    </div>
  )
}
