import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import LoginForm from "@/components/LoginForm"
import Logo from "@/components/Logo"

export const dynamic = "force-dynamic"

/** Same-site paths only: "//host" and "/\\host" are other sites. */
function safeNext(n?: string) {
  return n && /^\/(?![\/\\])/.test(n) ? n : "/"
}

export default async function LoginPage({ searchParams }: { searchParams: { email?: string; next?: string } }) {
  if (await getViewer()) redirect(safeNext(searchParams.next))
  return (
    <div className="pt-auth">
      <div className="pt-auth-form">
        <Logo />
        <div className="pt-auth-box">
          <LoginForm defaultEmail={searchParams.email || ""} next={safeNext(searchParams.next)} />
        </div>
        <p className="pt-auth-foot">GatiHire by Truckinzy · <a className="pt-link" href="mailto:hr@truckinzy.com">hr@truckinzy.com</a></p>
      </div>
      <div className="pt-auth-side" aria-hidden>
        <div className="pt-auth-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/gatihire-white.png" alt="" />
          <div className="pt-auth-bar" />
          <h2>Hiring for logistics, made simple.</h2>
          <ul>
            <li><span>✓</span><div><b>Pre-screened talent</b>Every candidate is checked before you see them.</div></li>
            <li><span>✓</span><div><b>Interviews, sorted</b>Share your times. We confirm and send the Meet invite.</div></li>
            <li><span>✓</span><div><b>One view for your team</b>Decisions, interviews and offers in one place.</div></li>
          </ul>
        </div>
      </div>
    </div>
  )
}
