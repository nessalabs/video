import { clsx } from "clsx"
import { useState } from "react"
import { readTimecode, timecode, type Rate } from "../timeline/model/time.ts"

export type TimecodeProps = { frame: number; rate: Rate; label?: string; large?: boolean; onSeek?: (frame: number) => void }

export function Timecode({ frame, rate, label = "Current time", large, onSeek }: TimecodeProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = timecode(frame, rate)
  const look = clsx("cr-timecode", large ? "time-large" : "time")
  if (!onSeek) return <span className={look}>{shown}</span>
  const read = draft === null ? null : readTimecode(draft, rate)
  const close = (keep: boolean) => {
    if (keep && read !== null) onSeek(read)
    setDraft(null)
  }
  return (
    <input
      className={look}
      aria-label={label}
      aria-invalid={draft !== null && read === null}
      size={11}
      value={draft ?? shown}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => close(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter") close(true)
        if (event.key === "Escape") close(false)
      }}
    />
  )
}
