"use client"

import { useState } from "react"
import { Icon, type IconName } from "./Icon"

/** A contact value shown in full, with Copy and an optional action link. */
export default function CopyField({ label, value, icon, actions = [], onCopy, oneLine }: {
  oneLine?: boolean
  label: string
  value: string
  icon: IconName
  actions?: { href: string; label: string; icon: IconName; external?: boolean }[]
  onCopy?: () => void
}) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(value) } catch {
      const t = document.createElement("textarea"); t.value = value; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove()
    }
    setDone(true); onCopy?.(); setTimeout(() => setDone(false), 1500)
  }
  return (
    <div className={`pt-copyf${oneLine ? " one" : ""}`}>
      <span className="pt-copyf-ic" aria-hidden><Icon name={icon} size={16} /></span>
      <div className="pt-copyf-v">
        <small>{label}</small>
        <span title={value}>{value}</span>
      </div>
      <div className="pt-copyf-act">
        <button type="button" className={`pt-copyf-btn${done ? " done" : ""}`} onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          <Icon name={done ? "check" : "copy"} size={14} />{done ? "Copied" : "Copy"}
        </button>
        {actions.map((a) => (
          <a key={a.label} className="pt-iconbtn" href={a.href} title={a.label} aria-label={a.label} {...(a.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}><Icon name={a.icon} size={16} /></a>
        ))}
      </div>
    </div>
  )
}
