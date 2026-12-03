import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import TopBar from "@/components/TopBar"
import LoginForm from "@/components/LoginForm"

export const dynamic = "force-dynamic"

/** Same-site paths only: "//host" and "/\\host" are other sites. */
function safeNext(n?: string) {
  return n && /^\/(?![\/\\])/.test(n) ? n : "/"
}

export default async function LoginPage({ searchParams }: { searchParams: { email?: string; next?: string } }) {
  if (await getViewer()) redirect(safeNext(searchParams.next))
  return (
    <>
      <TopBar />
      <main className="pt-login">
        <LoginForm defaultEmail={searchParams.email || ""} next={safeNext(searchParams.next)} />
      </main>
    </>
  )
}
