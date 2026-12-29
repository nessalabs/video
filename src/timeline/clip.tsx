import { clsx } from "clsx"
import type { HTMLAttributes, PointerEvent } from "react"
import { Filmstrip, type Strip } from "./filmstrip.tsx"
import type { ClipSpan, Grip, Kind } from "./model/clips.ts"
import { Waveform } from "./waveform.tsx"

export type ClipFace = {
  name: string
  strip?: Strip
  peaks?: readonly number[]
  gain?: number
  state?: "ready" | "making" | "missing"
  progress?: number
}

export type ClipProps = ClipSpan &
  ClipFace & {
    kind: Kind
    height: number
    pixelsPerFrame: number
    selected?: boolean
    lifted?: boolean
    muted?: boolean
    window?: readonly [number, number]
    length: number
    onGrip?: (grip: Grip, event: PointerEvent<HTMLElement>) => void
  } & Pick<HTMLAttributes<HTMLElement>, "onKeyDown" | "onFocus" | "style" | "tabIndex">

const nameRoom = 18

export function Clip(props: ClipProps) {
  const { kind, name, height, pixelsPerFrame, length, sourceStart, sourceLength, selected, lifted, muted, strip, peaks, gain, state = "ready", progress, onGrip, style, tabIndex = 0 } = props
  const width = Math.max(2, length * pixelsPerFrame)
  const [from, to] = props.window ?? [0, width]
  const face = height - nameRoom
  const grab = (grip: Grip) => (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation()
    onGrip?.(grip, event)
  }
  const percent = progress === undefined ? "" : `, ${Math.round(progress * 100)}%`
  const said = state === "making" ? `${name}, making${percent}` : state === "missing" ? `${name}, file missing` : name
  return (
    <div
      className={clsx("cr-clip")}
      role="button"
      aria-label={said}
      aria-pressed={!!selected}
      tabIndex={tabIndex}
      data-kind={kind}
      data-state={state}
      data-selected={selected || undefined}
      data-lifted={lifted || undefined}
      data-muted={muted || undefined}
      style={{ width, height, ...style }}
      onPointerDown={grab("body")}
      onKeyDown={props.onKeyDown}
      onFocus={props.onFocus}
    >
      <div className="cr-clip-face">
        {state === "making" && progress !== undefined && <span className="cr-clip-progress" style={{ transform: `scaleX(${progress})` }} />}
        {width > 28 && (
          <span className="cr-clip-name small" style={{ paddingLeft: Math.max(0, from) }}>
            <span>{name}</span>
            {state === "making" && <span className="cr-clip-note">{progress === undefined ? "Making" : `${Math.round(progress * 100)}%`}</span>}
            {state === "missing" && <span className="cr-clip-note">File missing</span>}
          </span>
        )}
        {state === "ready" && strip && <Filmstrip strip={strip} height={face} pixelsPerFrame={pixelsPerFrame} sourceStart={sourceStart} from={from} to={Math.min(to, width)} />}
        {state === "ready" && peaks && sourceLength !== null && (
          <Waveform peaks={peaks} gain={gain} height={face - 4} from={Math.max(0, from)} to={Math.min(to, width)} firstPeak={(sourceStart / sourceLength) * peaks.length} peaksPerPixel={peaks.length / sourceLength / pixelsPerFrame} />
        )}
      </div>
      {onGrip && <span className="cr-grip" data-side="start" onPointerDown={grab("start")} />}
      {onGrip && <span className="cr-grip" data-side="end" onPointerDown={grab("end")} />}
    </div>
  )
}
