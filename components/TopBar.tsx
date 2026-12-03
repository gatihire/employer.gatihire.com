import Link from "next/link"
import type { ReactNode } from "react"
import Logo from "./Logo"
import SignOutButton from "./SignOutButton"

export default function TopBar({ clientName, viewerName, crumb }: { clientName?: string; viewerName?: string; crumb?: ReactNode }) {
  return (
    <header className="pt-top">
      <Link href="/" style={{ textDecoration: "none" }}><Logo /></Link>
      {crumb ? <nav className="pt-crumb" aria-label="Breadcrumb">{crumb}</nav> : null}
      <div className="pt-who">
        {clientName ? <span><strong>{clientName}</strong>{viewerName ? ` · ${viewerName}` : ""}</span> : null}
        {clientName ? <SignOutButton /> : null}
      </div>
    </header>
  )
}
