"use client"

import Logo from "@/components/Logo"

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <header className="pt-top"><Logo /></header>
      <main className="pt-scroll">
        <div className="pt-wrap" style={{ maxWidth: 520, paddingTop: 64, display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="pt-h1">Something went wrong on our side</h1>
          <p className="pt-sub">Nothing you did was lost. Try again — if it keeps happening, contact your GatiHire account manager.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="pt-btn dark" onClick={reset}>Try again</button>
            <a className="pt-btn" href="/">Go to your roles</a>
          </div>
        </div>
      </main>
    </>
  )
}
