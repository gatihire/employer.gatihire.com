import Link from "next/link"
import Logo from "@/components/Logo"

export default function NotFound() {
  return (
    <main className="pt-scroll">
      <div className="pt-wrap" style={{ maxWidth: 520, paddingTop: 48, display: "flex", flexDirection: "column", gap: 14 }}>
        <Link href="/" style={{ marginBottom: 24 }}><Logo /></Link>
        <h1 className="pt-h1">This page isn&apos;t available</h1>
        <p className="pt-sub">It isn&apos;t shared with your company, or the link is wrong.</p>
        <div><Link className="pt-btn primary" href="/">Go to Home</Link></div>
      </div>
    </main>
  )
}
