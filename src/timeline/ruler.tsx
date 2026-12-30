import { ticks, type Rate } from "./model/time.ts"

export type RulerProps = { rate: Rate; pixelsPerFrame: number; from: number; to: number }

export function Ruler({ rate, pixelsPerFrame, from, to }: RulerProps) {
  return (
    <div className="cr-ruler" aria-hidden>
      {ticks(from, to, pixelsPerFrame, rate).map(({ frame, label }) => (
        <span key={frame} className="cr-tick small" data-named={label !== null || undefined} style={{ left: frame * pixelsPerFrame }}>{label}</span>
      ))}
    </div>
  )
}
