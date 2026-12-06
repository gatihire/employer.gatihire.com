/** Instant placeholders while a page's data loads (used by app/** /loading.tsx). */

function Bar({ w = "100%", h = 14, r = 8, style }: { w?: number | string; h?: number; r?: number; style?: React.CSSProperties }) {
  return <div className="pt-skel" style={{ width: w, height: h, borderRadius: r, ...style }} />
}

function NavSkeleton() {
  return (
    <aside className="pt-nav" aria-hidden>
      <div className="pt-nav-top" style={{ paddingLeft: 8 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/gatihire.png" alt="" style={{ height: 17, width: "auto" }} />
      </div>
      <div className="pt-nav-company"><Bar w={70} h={10} /><Bar w="85%" h={16} style={{ marginTop: 8 }} /></div>
      <div className="pt-nav-list">{[0, 1, 2, 3].map((i) => <div key={i} className="pt-nav-item"><Bar w={18} h={18} r={5} /><Bar w={`${50 + i * 8}%`} h={12} /></div>)}</div>
    </aside>
  )
}

export function PageSkeleton({ kind }: { kind: "home" | "list" | "board" | "account" }) {
  return (
    <div className="pt-app" aria-busy="true" aria-label="Loading">
      <NavSkeleton />
      <div className="pt-page">
        {kind === "board" ? (
          <>
            <div className="pt-rolebar"><div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}><Bar w={120} h={11} /><Bar w={320} h={22} /><Bar w={220} h={12} /></div><Bar w={260} h={36} /></div>
            <div className="pt-tabsbar" style={{ gap: 18, alignItems: "center", height: 44 }}>{[90, 110, 120, 60, 90].map((w, i) => <Bar key={i} w={w} h={12} />)}</div>
            <div className="pt-rlist"><div className="pt-list">{[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 18, padding: "18px" }}><div style={{ display: "flex", flexDirection: "column", gap: 8 }}><Bar w="60%" h={15} /><Bar w="80%" h={12} /><Bar w="50%" h={12} /></div><div style={{ display: "flex", flexDirection: "column", gap: 8 }}><Bar w="40%" h={12} /><Bar w="70%" h={12} /></div><Bar w={180} h={30} /></div>)}</div></div>
          </>
        ) : (
          <main className="pt-scroll">
            <div className="pt-wrap" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              {kind === "home" ? (
                <>
                  <div className="pt-skel" style={{ height: 134, borderRadius: 16 }} />
                  <div className="pt-stats">{[0, 1, 2, 3].map((i) => <div key={i} className="pt-skel" style={{ height: 80, borderRadius: 12 }} />)}</div>
                  <div className="pt-home"><div><div className="pt-skel" style={{ height: 120, borderRadius: 12 }} /><div className="pt-skel" style={{ height: 120, borderRadius: 12 }} /></div><div><div className="pt-skel" style={{ height: 180, borderRadius: 12 }} /></div></div>
                </>
              ) : kind === "account" ? (
                <>
                  <Bar w={220} h={26} />
                  <div className="pt-acc"><div style={{ display: "flex", flexDirection: "column", gap: 14 }}><div className="pt-skel" style={{ height: 180, borderRadius: 12 }} /><div className="pt-skel" style={{ height: 140, borderRadius: 12 }} /></div><div className="pt-skel" style={{ height: 220, borderRadius: 12 }} /></div>
                </>
              ) : (
                <>
                  <Bar w={160} h={26} />
                  <div className="pt-list">{[0, 1, 2, 3].map((i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, padding: "16px 18px" }}><div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}><Bar w="45%" h={15} /><Bar w="25%" h={12} /></div><Bar w={80} h={30} /></div>)}</div>
                </>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  )
}
