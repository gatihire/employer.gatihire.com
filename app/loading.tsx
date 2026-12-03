import Logo from "@/components/Logo"

export default function Loading() {
  return (
    <>
      <header className="pt-top"><Logo /></header>
      <main className="pt-scroll" aria-busy="true" aria-label="Loading">
        <div className="pt-wrap" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="pt-skel" style={{ height: 14, width: 180 }} />
          <div className="pt-skel" style={{ height: 30, width: "min(520px, 90%)" }} />
          <div className="pt-skel" style={{ height: 16, width: "min(640px, 95%)" }} />
          {[0, 1, 2].map((i) => <div key={i} className="pt-skel" style={{ height: 84 }} />)}
        </div>
      </main>
    </>
  )
}
