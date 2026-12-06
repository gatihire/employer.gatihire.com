import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { loadWorkspace } from "@/lib/nav"
import Shell from "@/components/Shell"
import RoleRequestForm from "@/components/RoleRequestForm"

export const dynamic = "force-dynamic"

export default async function NewRolePage() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/roles/new")
  const ws = await loadWorkspace(viewer)
  return (
    <Shell active="roles" viewer={viewer} others={ws.others} counts={ws.counts} title="Request a new role" crumb={<><Link href="/roles">Roles</Link><span aria-hidden>/</span><b>New role</b></>}>
      <RoleRequestForm />
    </Shell>
  )
}
