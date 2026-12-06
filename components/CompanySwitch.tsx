"use client"

/** Company name in full; a small "Switch" picker only when this email has other companies. */
export default function CompanySwitch({ current, others }: { current: string; others: { contactId: string; clientName: string }[] }) {
  return (
    <span className="pt-company">
      <strong title={current}>{current}</strong>
      {others.length ? (
        <select
          className="pt-company-switch"
          aria-label="Switch company"
          value=""
          onChange={async (e) => {
            const id = e.target.value
            if (!id) return
            const res = await fetch("/api/auth/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId: id }) })
            if (res.ok) window.location.href = "/"
          }}
        >
          <option value="">Switch company</option>
          {others.map((o) => <option key={o.contactId} value={o.contactId}>{o.clientName}</option>)}
        </select>
      ) : null}
    </span>
  )
}
