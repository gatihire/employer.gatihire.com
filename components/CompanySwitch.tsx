"use client"

export default function CompanySwitch({ current, others }: { current: string; others: { contactId: string; clientName: string }[] }) {
  if (!others.length) return <strong>{current}</strong>
  return (
    <select
      className="pt-select"
      aria-label="Switch company"
      value=""
      onChange={async (e) => {
        const id = e.target.value
        if (!id) return
        const res = await fetch("/api/auth/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId: id }) })
        if (res.ok) window.location.href = "/"
      }}
    >
      <option value="">{current}</option>
      {others.map((o) => <option key={o.contactId} value={o.contactId}>Switch to {o.clientName}</option>)}
    </select>
  )
}
