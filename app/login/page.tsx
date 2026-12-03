import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import TopBar from "@/components/TopBar"
import LoginForm from "@/components/LoginForm"

export const dynamic = "force-dynamic"

export default async function LoginPage({ searchParams }: { searchParams: { email?: string; next?: string } }) {
  if (await getViewer()) redirect(searchParams.next?.startsWith("/") ? searchParams.next : "/")
  return (
    <>
      <TopBar />
      <main className="pt-login">
        <LoginForm defaultEmail={searchParams.email || ""} next={searchParams.next?.startsWith("/") ? searchParams.next : "/"} />
      </main>
    </>
  )
}
