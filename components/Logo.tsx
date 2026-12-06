/** GatiHire wordmark (our own copy in /public/brand) + a small "for employers" label. */
export default function Logo({ white = false, label = true }: { white?: boolean; label?: boolean }) {
  return (
    <span className="pt-logo" aria-label="GatiHire for employers">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={white ? "/brand/gatihire-white.png" : "/brand/gatihire.png"} alt="GatiHire" width={104} height={18} />
      {label ? <small>for employers</small> : null}
    </span>
  )
}
