import Link from "next/link"
import type { ReactNode } from "react"
import Logo from "./Logo"
import SignOutButton from "./SignOutButton"
import CompanySwitch from "./CompanySwitch"

export default function TopBar({ clientName, viewerName, crumb, otherCompanies = [] }: { clientName?: string; viewerName?: string; crumb?: ReactNode; otherCompanies?: { contactId: string; clientName: string }[] }) {
  return (
    <header className="pt-top">
      <Link href="/" style={{ textDecoration: "none" }}><Logo /></Link>
      {crumb ? <nav className="pt-crumb" aria-label="Breadcrumb">{crumb}</nav> : null}
      <div className="pt-who">
        {clientName ? <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><CompanySwitch current={clientName} others={otherCompanies} /><span className="hide-sm">{viewerName ? ` · ${viewerName}` : ""}</span></span> : null}
        {clientName ? <SignOutButton /> : null}
      </div>
    </header>
  )
}
