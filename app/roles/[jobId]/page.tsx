import { notFound, redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { getBoard, markRoleSeen } from "@/lib/data"
import Board from "@/components/Board"
import TopBar from "@/components/TopBar"

export const dynamic = "force-dynamic"

export default async function RolePage({ params, searchParams }: { params: { jobId: string }; searchParams: { c?: string } }) {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/roles/${params.jobId}${searchParams.c ? `?c=${searchParams.c}` : ""}`)}`)
  let board: Awaited<ReturnType<typeof getBoard>> = null
  try {
    board = await getBoard(viewer.clientId, params.jobId, viewer.contactId)
  } catch {
    return (
      <>
        <TopBar clientName={viewer.clientName} viewerName={viewer.name} />
        <main className="pt-scroll"><div className="pt-wrap"><div className="pt-empty">We couldn't load this role just now. Refresh the page to try again.</div></div></main>
      </>
    )
  }
  // Someone else's role, or never shared: a plain 404 reveals nothing.
  if (!board) notFound()
  // "New since your last visit" uses the previous visit (already in `board`);
  // record this one for next time.
  void markRoleSeen(viewer.contactId, params.jobId, viewer.clientId).catch(() => {})
  return <Board initial={board} initialOpen={searchParams.c || null} viewer={{ name: viewer.name, clientName: viewer.clientName }} />
}
