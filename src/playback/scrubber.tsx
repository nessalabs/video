import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { timecode, type Rate } from "../timeline/model/time.ts"

export type ScrubberProps = {
  frame: number
  length: number
  rate: Rate
  onSeek: (frame: number) => void
  onHold?: (holding: boolean) => void
  marks?: readonly { at: number; name: string }[]
  peek?: (frame: number) => ReactNode
}

export function Scrubber({ frame, length, rate, onSeek, onHold, marks = [], peek }: ScrubberProps) {
  const [hover, setHover] = useState<number | null>(null)
  const [held, setHeld] = useState(false)
  const at = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.round(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * length)
  }
  const hold = (on: boolean) => {
    setHeld(on)
    onHold?.(on)
  }
  const move = (event: PointerEvent<HTMLElement>) => {
    const to = at(event)
    setHover(to)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) onSeek(to)
  }
  const keys = (event: KeyboardEvent) => {
    const by = event.shiftKey ? 10 : 1
    const to = { ArrowLeft: frame - by, ArrowRight: frame + by, Home: 0, End: length } as Record<string, number>
    if (!Object.hasOwn(to, event.key)) return
    event.preventDefault()
    event.stopPropagation()
    onSeek(Math.min(length, Math.max(0, to[event.key]!)))
  }
  const done = length ? frame / length : 0
  return (
    <div
      className="cr-scrubber"
      role="slider"
      tabIndex={0}
      aria-label="Position"
      aria-valuemin={0}
      aria-valuemax={length}
      aria-valuenow={frame}
      aria-valuetext={timecode(frame, rate)}
      data-held={held || undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        hold(true)
        onSeek(at(event))
      }}
      onPointerMove={move}
      onLostPointerCapture={() => hold(false)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={keys}
    >
      <span className="cr-scrubber-track">
        {hover !== null && <span className="cr-scrubber-ahead" style={{ transform: `scaleX(${hover / length})` }} />}
        <span className="cr-scrubber-done" style={{ transform: `scaleX(${done})` }} />
        {marks.map((mark) => <span key={mark.at} className="cr-scrubber-mark" title={mark.name} style={{ left: `${(mark.at / length) * 100}%` }} />)}
      </span>
      <span className="cr-scrubber-knob" style={{ left: `${done * 100}%` }} />
      {hover !== null && (
        <span className="cr-scrubber-peek small" aria-hidden style={{ left: `clamp(${peek ? 66 : 38}px, ${(hover / length) * 100}%, 100% - ${peek ? 66 : 38}px)` }}>
          {peek?.(hover)}
          <span>{timecode(hover, rate)}</span>
        </span>
      )}
    </div>
  )
}
