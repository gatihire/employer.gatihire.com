import Logo from "@/components/Logo"

export default function Loading() {
  return (
    <>
      <header className="pt-top"><Logo /></header>
      <div className="pt-rolebar"><div className="pt-skel" style={{ height: 36, width: 280 }} /></div>
      <main className="pt-kanban" aria-busy="true" aria-label="Loading candidates">
        {[0, 1, 2, 3, 4].map((c) => (
          <section key={c} className="pt-col">
            <div className="pt-col-head"><div className="pt-skel" style={{ height: 12, width: 90 }} /></div>
            <div className="pt-col-body">{c < 2 ? [0, 1, 2].map((i) => <div key={i} className="pt-skel" style={{ height: 92 }} />) : null}</div>
          </section>
        ))}
      </main>
    </>
  )
}
