import Link from "next/link"
import type { ReactNode } from "react"
import Logo from "./Logo"
import SignOutButton from "./SignOutButton"
import CompanySwitch from "./CompanySwitch"
import { Icon, type IconName } from "./Icon"
import type { NavCounts } from "@/lib/nav"
import { gatiContact } from "@/lib/nav"
import { cookies } from "next/headers"
import NavToggle from "./NavToggle"

export type NavKey = "home" | "roles" | "interviews" | "account"

const NAV: { key: NavKey; href: string; label: string; icon: IconName; count?: keyof NavCounts; tone?: "orange" | "navy" }[] = [
  { key: "home", href: "/", label: "Home", icon: "home", count: "todo", tone: "orange" },
  { key: "roles", href: "/roles", label: "Roles", icon: "roles", count: "roles", tone: "orange" },
  { key: "interviews", href: "/interviews", label: "Interviews", icon: "calendar", count: "interviews", tone: "navy" },
  { key: "account", href: "/account", label: "Team & account", icon: "team" },
]

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?"
}

/** Signed-in frame: sidebar (desktop), bottom tabs (phone), page header. */
export default function Shell({ active, viewer, others = [], counts, title, crumb, actions, children, bare }: {
  active: NavKey
  viewer: { name: string; email: string; clientName: string }
  others?: { contactId: string; clientName: string }[]
  counts: NavCounts
  title?: ReactNode
  crumb?: ReactNode
  actions?: ReactNode
  children: ReactNode
  /** The page draws its own header (role board). */
  bare?: boolean
}) {
  const gh = gatiContact()
  const min = cookies().get("emp_nav")?.value === "min"
  return (
    <div className={`pt-app${min ? " nav-min" : ""}`}>
      <aside className="pt-nav" aria-label="Main">
        <div className="pt-nav-top">
          <Link href="/" className="pt-nav-logo" aria-label="GatiHire home"><Logo /></Link>
          <span className="pt-nav-mark" aria-hidden>G</span>
          <NavToggle initial={min} />
        </div>
        <div className="pt-nav-company" title={viewer.clientName}>
          <span className="pt-nav-co" aria-hidden>{initials(viewer.clientName)}</span>
          <span className="pt-nav-k">Company</span>
          <CompanySwitch current={viewer.clientName} others={others} />
        </div>
        <nav className="pt-nav-list">
          {NAV.map((n) => {
            const c = n.count ? counts[n.count] : 0
            return (
              <Link key={n.key} href={n.href} className="pt-nav-item" aria-current={active === n.key ? "page" : undefined} title={n.label}>
                <Icon name={n.icon} />
                <span>{n.label}</span>
                {c ? <b className={`pt-badge ${n.tone || ""}`}>{c}</b> : null}
              </Link>
            )
          })}
        </nav>
        <div className="pt-nav-foot">
          <div className="pt-help">
            <span className="pt-nav-k">Your GatiHire team</span>
            <a href={`mailto:${gh.email}`}>{gh.email}</a>
            {gh.phone || gh.whatsapp ? (
              <div className="pt-help-row">
                {gh.phone ? <a className="pt-btn sm" href={`tel:${gh.phone.replace(/\s/g, "")}`}><Icon name="phone" />Call</a> : null}
                {gh.whatsapp ? <a className="pt-btn sm" href={`https://wa.me/${gh.whatsapp}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" />WhatsApp</a> : null}
              </div>
            ) : null}
          </div>
          <div className="pt-me" title={`${viewer.name} · ${viewer.email}`}>
            <span className="pt-me-av" aria-hidden>{initials(viewer.name)}</span>
            <span className="pt-me-t"><b>{viewer.name}</b><small>{viewer.email}</small></span>
            <SignOutButton compact />
          </div>
        </div>
      </aside>

      <div className="pt-page">
        <header className="pt-mobile-top">
          <Link href="/" aria-label="GatiHire home"><Logo /></Link>
          <CompanySwitch current={viewer.clientName} others={others} />
        </header>
        {bare ? children : (
          <main className="pt-scroll">
            <div className="pt-wrap">
              {title || crumb || actions ? (
                <div className="pt-pagehead">
                  <div>
                    {crumb ? <nav className="pt-crumb" aria-label="Breadcrumb">{crumb}</nav> : null}
                    {title ? <h1 className="pt-h1">{title}</h1> : null}
                  </div>
                  {actions ? <div className="pt-pagehead-actions">{actions}</div> : null}
                </div>
              ) : null}
              {children}
            </div>
          </main>
        )}
      </div>

      <nav className="pt-tabbar" aria-label="Main">
        {NAV.map((n) => {
          const c = n.count ? counts[n.count] : 0
          return (
            <Link key={n.key} href={n.href} aria-current={active === n.key ? "page" : undefined}>
              <span className="pt-tabbar-ic"><Icon name={n.icon} />{c ? <b className={`pt-badge ${n.tone || ""}`}>{c}</b> : null}</span>
              <span>{n.key === "account" ? "Account" : n.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
