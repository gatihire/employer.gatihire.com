"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import PdfPages from "./PdfPages"

type State =
  | { k: "loading" }
  | { k: "pdf"; url: string }
  | { k: "html"; html: string; url: string }
  | { k: "download"; url: string; reason: string }
  | { k: "error"; message: string }

/** The résumé inside the portal: PDF in a frame, Word converted to text, else download. */
export default function ResumeModal({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [s, setS] = useState<State>({ k: "loading" })
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose() } }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onClose])

  useEffect(() => {
    let off = false
    ;(async () => {
      try {
        const r = await fetch(`/api/candidates/${id}/media?kind=resume`, { cache: "no-store" })
        const j = await r.json().catch(() => ({}))
        if (off) return
        if (!r.ok || !j.url) return setS({ k: "error", message: j.error || "We couldn't open the résumé." })
        if (j.ext === "pdf") return setS({ k: "pdf", url: j.url })
        if (j.ext === "docx") {
          const h = await fetch(`/api/candidates/${id}/resume-html`, { cache: "no-store" })
          const hj = await h.json().catch(() => ({}))
          if (off) return
          return setS(h.ok && hj.html ? { k: "html", html: hj.html, url: j.url } : { k: "download", url: j.url, reason: hj.error || "Preview isn't available for this file." })
        }
        setS({ k: "download", url: j.url, reason: "This file type can't be previewed here." })
      } catch {
        if (!off) setS({ k: "error", message: "You seem to be offline. Try again." })
      }
    })()
    return () => { off = true }
  }, [id])

  const pdfFailed = useCallback(() => setS((cur) => (cur.k === "pdf" ? { k: "download", url: cur.url, reason: "We couldn't show this PDF here." } : cur)), [])
  const url = s.k === "pdf" || s.k === "html" || s.k === "download" ? s.url : null
  return (
    <div className="pt-scrim top" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pt-resume" role="dialog" aria-modal="true" aria-label={`${name} — résumé`}>
        <div className="pt-resume-head">
          <span className="pt-strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name} · Résumé</span>
          <span style={{ marginLeft: "auto" }} />
          {url ? <a className="pt-btn sm" href={url} download target="_blank" rel="noopener noreferrer">Download</a> : null}
          <button ref={closeRef} className="pt-btn sm" onClick={onClose}>Close</button>
        </div>
        {s.k === "loading" ? <div className="pt-resume-doc"><div className="pt-skel" style={{ maxWidth: 780, height: "90%", margin: "0 auto" }} /></div> : null}
        {s.k === "pdf" ? <PdfPages src={`/api/candidates/${id}/resume-file`} onError={pdfFailed} /> : null}
        {s.k === "html" ? <div className="pt-resume-doc"><article dangerouslySetInnerHTML={{ __html: s.html }} /></div> : null}
        {s.k === "download" || s.k === "error" ? (
          <div className="pt-resume-doc" style={{ display: "grid", placeItems: "center" }}>
            <div className="pt-card pt-pad" style={{ maxWidth: 420, textAlign: "center", display: "flex", flexDirection: "column", gap: 12 }}>
              <p>{s.k === "error" ? s.message : s.reason}</p>
              {s.k === "download" ? <a className="pt-btn primary" href={s.url} target="_blank" rel="noopener noreferrer">Download résumé</a> : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
