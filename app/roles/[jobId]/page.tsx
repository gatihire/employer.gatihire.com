import { notFound, redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { getBoard } from "@/lib/data"
import Board from "@/components/Board"
import TopBar from "@/components/TopBar"

export const dynamic = "force-dynamic"

export default async function RolePage({ params }: { params: { jobId: string } }) {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=/roles/${params.jobId}`)
  let board: Awaited<ReturnType<typeof getBoard>> = null
  try {
    board = await getBoard(viewer.clientId, params.jobId)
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
  return <Board initial={board} viewer={{ name: viewer.name, clientName: viewer.clientName }} />
}
