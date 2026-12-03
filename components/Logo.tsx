export default function Logo() {
  return (
    <span className="pt-logo" aria-label="GatiHire Partners">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
        <rect x="1" y="1" width="30" height="30" rx="8" fill="var(--pt-brand)" />
        <path d="M8 20 L14 12 L14 17 L20 17 L20 12 L26 20" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>gatihire<i>.</i></span>
      <span style={{ fontWeight: 600, color: "var(--pt-mute)", fontSize: 13 }}>Partners</span>
    </span>
  )
}
