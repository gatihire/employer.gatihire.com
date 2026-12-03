import Link from "next/link"
import TopBar from "@/components/TopBar"

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="pt-scroll">
        <div className="pt-wrap" style={{ maxWidth: 520, paddingTop: 64, display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="pt-h1">This page isn't available</h1>
          <p className="pt-sub">It may not be shared with your company, or the link is wrong.</p>
          <div><Link className="pt-btn" href="/">Go to your roles</Link></div>
        </div>
      </main>
    </>
  )
}
