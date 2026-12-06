"use client"

import { useEffect, useRef, useState } from "react"

const SPEEDS = [1, 1.25, 1.5, 2]
const t = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00"
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`
}

/**
 * Screening-call recording: play/pause, ±10 s, seek, real time, speed.
 * The signed link (10 min) is fetched on first play, so opening the profile
 * doesn't count as a listen. Some recordings don't report their length
 * (duration = Infinity); then we use the call length we have on record.
 */
export default function CallPlayer({ candidateId, knownDuration }: { candidateId: string; knownDuration: number | null }) {
  const audio = useRef<HTMLAudioElement>(null)
  const wantPlay = useRef(false)
  const [src, setSrc] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pos, setPos] = useState(0)
  const [dur, setDur] = useState<number>(knownDuration || 0)
  const [speed, setSpeed] = useState(1)

  useEffect(() => { setSrc(null); setPlaying(false); setPos(0); setDur(knownDuration || 0); setErr(null) }, [candidateId, knownDuration])
  useEffect(() => { if (audio.current) audio.current.playbackRate = speed }, [speed, src])
  // First play: start as soon as the fetched link is on the element.
  useEffect(() => {
    const a = audio.current
    if (!a || !src || !wantPlay.current) return
    wantPlay.current = false
    a.playbackRate = speed
    a.play().catch(() => setErr("Couldn't play the recording."))
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = async () => {
    if (src) return src
    setLoading(true); setErr(null)
    try {
      const r = await fetch(`/api/candidates/${candidateId}/media?kind=recording`)
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.url) { setErr(j.error || "Couldn't open the recording."); return null }
      setSrc(j.url)
      return j.url as string
    } catch { setErr("You seem to be offline."); return null } finally { setLoading(false) }
  }

  const toggle = async () => {
    const a = audio.current
    if (!a) return
    if (!src) { wantPlay.current = true; if (!(await load())) wantPlay.current = false; return }
    if (a.paused) { a.playbackRate = speed; await a.play().catch(() => setErr("Couldn't play the recording.")) } else a.pause()
  }
  const seek = (to: number) => { const a = audio.current; if (a && src) { a.currentTime = Math.max(0, Math.min(to, dur || a.duration || to)); setPos(a.currentTime) } }
  const onMeta = () => {
    const a = audio.current
    if (!a) return
    if (Number.isFinite(a.duration) && a.duration > 0) setDur(a.duration)
  }

  const pct = dur ? Math.min(100, (pos / dur) * 100) : 0
  return (
    <div className="pt-player">
      <audio
        ref={audio} src={src || undefined} preload="metadata"
        onLoadedMetadata={onMeta} onDurationChange={onMeta}
        onTimeUpdate={(e) => { const a = e.currentTarget; setPos(a.currentTime); if (!dur && Number.isFinite(a.duration)) setDur(a.duration) }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onError={() => src && setErr("Couldn't play the recording. Try again.")}
      />
      <button className="pt-play" onClick={toggle} disabled={loading} aria-label={playing ? "Pause" : "Play"}>
        {loading ? <span className="pt-spin" aria-hidden /> : playing
          ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>}
      </button>
      <button className="pt-skip" onClick={() => seek(pos - 10)} disabled={!src} aria-label="Back 10 seconds">−10</button>
      <div className="pt-track">
        <input type="range" min={0} max={dur || 0} step={0.5} value={Math.min(pos, dur || 0)} onChange={(e) => seek(Number(e.target.value))} disabled={!src || !dur} aria-label="Seek" style={{ ["--p" as any]: `${pct}%` }} />
        <span className="pt-time">{t(pos)} / {t(dur)}</span>
      </div>
      <button className="pt-skip" onClick={() => seek(pos + 10)} disabled={!src} aria-label="Forward 10 seconds">+10</button>
      <div className="pt-speed" role="group" aria-label="Speed">
        {SPEEDS.map((s) => <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}x</button>)}
      </div>
      {err ? <p className="pt-err" role="alert" style={{ flexBasis: "100%" }}>{err}</p> : null}
    </div>
  )
}
