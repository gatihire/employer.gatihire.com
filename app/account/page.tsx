import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { gatiContact, loadWorkspace } from "@/lib/nav"
import { ago } from "@/lib/candidate-ui"
import Shell from "@/components/Shell"
import TeamManager, { type Member } from "@/components/TeamManager"
import SignOutAll from "@/components/SignOutAll"
import { CalendarFeed, EmailPrefs } from "@/components/AccountPrefs"
import { feedToken } from "@/lib/calendarFeed"
import { Icon } from "@/components/Icon"

export const dynamic = "force-dynamic"

export default async function AccountPage() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/account")
  const [ws, team, company] = await Promise.all([
    loadWorkspace(viewer),
    supabaseAdmin.from("client_contacts").select("id, name, email, designation, last_login_at, created_at, is_primary, session_version, notify_prefs").eq("client_id", viewer.clientId).eq("portal_access", true).is("revoked_at", null).order("created_at", { ascending: true }),
    supabaseAdmin.from("clients").select("name, website, industry, location, logo_url, employee_count").eq("id", viewer.clientId).maybeSingle(),
  ])
  const members: Member[] = ((team.data || []) as any[]).map((m) => ({ id: m.id, name: m.name, email: m.email, designation: m.designation || null, lastLogin: m.last_login_at ? ago(m.last_login_at) : null, you: m.id === viewer.contactId }))
  const me = ((team.data || []) as any[]).find((m) => m.id === viewer.contactId)
  const c: any = company.data || {}
  const gh = gatiContact()

  return (
    <Shell active="account" viewer={viewer} others={ws.others} counts={ws.counts} title="Team & account">
      <div className="pt-acc">
        <div style={{ display: "flex", flexDirection: "column", gap: 28, minWidth: 0 }}>
          <TeamManager members={members} company={viewer.clientName} />

          <section className="pt-section" aria-label="Company">
            <h2 className="pt-h2">Company</h2>
            <div className="pt-card">
              <dl className="pt-kv">
                <dt>Name</dt><dd>{c.name || viewer.clientName}</dd>
                {c.industry ? <><dt>Industry</dt><dd>{c.industry}</dd></> : null}
                {c.location ? <><dt>Location</dt><dd>{c.location}</dd></> : null}
                {c.employee_count ? <><dt>Size</dt><dd>{c.employee_count}</dd></> : null}
                {c.website ? <><dt>Website</dt><dd><a className="pt-link" href={/^https?:\/\//.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer">{String(c.website).replace(/^https?:\/\//, "")}</a></dd></> : null}
              </dl>
            </div>
            <p className="pt-small">Something out of date? <a className="pt-link" href={`mailto:${gh.email}?subject=${encodeURIComponent(`Update company details: ${viewer.clientName}`)}`}>Tell us</a></p>
          </section>
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <section className="pt-section" aria-label="Your GatiHire team">
            <h2 className="pt-h2">Your GatiHire team</h2>
            <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p className="pt-sub" style={{ color: "var(--ink2)" }}>We shortlist, screen and schedule for you. Reach us any time.</p>
              <a className="pt-btn" href={`mailto:${gh.email}`}><Icon name="mail" />{gh.email}</a>
              {gh.phone ? <a className="pt-btn" href={`tel:${gh.phone.replace(/\s/g, "")}`}><Icon name="phone" />{gh.phone}</a> : null}
              {gh.whatsapp ? <a className="pt-btn" href={`https://wa.me/${gh.whatsapp}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" />WhatsApp us</a> : null}
            </div>
          </section>

          <section className="pt-section" aria-label="Calendar">
            <h2 className="pt-h2">Interview calendar</h2>
            {me ? <CalendarFeed url={`${(process.env.EMPLOYER_PORTAL_URL || "https://employer.gatihire.com").replace(/\/$/, "")}/api/calendar/${feedToken(viewer.contactId, Number(me.session_version || 0))}.ics`} /> : null}
          </section>

          <section className="pt-section" aria-label="Email notifications">
            <h2 className="pt-h2">Email notifications</h2>
            <EmailPrefs initial={{ new_candidates: me?.notify_prefs?.new_candidates !== false, reminders: me?.notify_prefs?.reminders !== false }} />
          </section>

          <section className="pt-section" aria-label="Your sign-in">
            <h2 className="pt-h2">Your sign-in</h2>
            <div className="pt-card">
              <dl className="pt-kv" style={{ gridTemplateColumns: "100px minmax(0,1fr)" }}>
                <dt>Email</dt><dd>{viewer.email}</dd>
                <dt>Method</dt><dd>One-time code by email</dd>
                {me?.last_login_at ? <><dt>Last sign-in</dt><dd>{ago(me.last_login_at)}</dd></> : null}
              </dl>
              <div style={{ padding: "0 18px 16px" }}><SignOutAll /></div>
            </div>
          </section>
        </aside>
      </div>
    </Shell>
  )
}
