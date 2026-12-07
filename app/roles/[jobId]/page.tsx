import { notFound, redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { getBoard, markRoleSeen } from "@/lib/data"
import Board from "@/components/Board"
import Shell from "@/components/Shell"
import { loadWorkspace } from "@/lib/nav"
import { roleStateFor } from "@/lib/roleStateData"

export const dynamic = "force-dynamic"

export default async function RolePage({ params, searchParams }: { params: { jobId: string }; searchParams: { c?: string } }) {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/roles/${params.jobId}${searchParams.c ? `?c=${searchParams.c}` : ""}`)}`)
  let board: Awaited<ReturnType<typeof getBoard>> = null
  const ws = await loadWorkspace(viewer)
  try {
    board = await getBoard(viewer.clientId, params.jobId, viewer.contactId)
  } catch {
    return (
      <Shell active="roles" viewer={viewer} others={ws.others} counts={ws.counts}>
        <div className="pt-empty">We couldn&apos;t load this role. Refresh to try again.</div>
      </Shell>
    )
  }
  // Someone else's role, or never shared: a plain 404 reveals nothing.
  if (!board) notFound()
  // "New since your last visit" uses the previous visit (already in `board`);
  // record this one for next time.
  void markRoleSeen(viewer.contactId, params.jobId, viewer.clientId).catch(() => {})
  return (
    <Shell active="roles" viewer={viewer} others={ws.others} counts={ws.counts} bare>
      <Board initial={board} initialOpen={searchParams.c || null} viewer={{ name: viewer.name, clientName: viewer.clientName }} roleState={await roleStateFor(viewer.clientId, params.jobId)} />
    </Shell>
  )
}
