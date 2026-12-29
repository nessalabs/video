import { useRef, type KeyboardEvent, type PointerEvent } from "react"

export type Keyframe = { id: string; at: number; value: number }

export type KeyframesProps = {
  label: string
  points: readonly Keyframe[]
  length: number
  min?: number
  max?: number
  unit?: string
  height?: number
  selected?: string | null
  onSelect?: (id: string) => void
  onChange: (point: Keyframe) => void
}

const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

export function between(points: readonly Keyframe[], id: string, at: number, length: number) {
  const sorted = [...points].sort((a, b) => a.at - b.at)
  const i = sorted.findIndex((point) => point.id === id)
  return within(Math.round(at), i > 0 ? sorted[i - 1]!.at + 1 : 0, i < sorted.length - 1 ? sorted[i + 1]!.at - 1 : length)
}

export function Keyframes({ label, points, length, min = 0, max = 100, unit = "", height = 72, selected, onSelect, onChange }: KeyframesProps) {
  const lane = useRef<HTMLDivElement>(null)
  const pad = 10
  const x = (at: number) => (at / length) * 100
  const y = (value: number) => pad + (1 - (value - min) / (max - min)) * (height - pad * 2)
  const sorted = [...points].sort((a, b) => a.at - b.at)
  const line = sorted.length ? [[0, y(sorted[0]!.value)], ...sorted.map((point) => [x(point.at), y(point.value)]), [100, y(sorted.at(-1)!.value)]].map((pair) => pair.join(",")).join(" ") : ""
  const drag = (point: Keyframe) => (event: PointerEvent<HTMLElement>) => {
    if (event.type === "pointerdown") {
      event.currentTarget.setPointerCapture(event.pointerId)
      onSelect?.(point.id)
      return
    }
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = lane.current!.getBoundingClientRect()
    const value = min + (1 - (event.clientY - box.top - pad) / (height - pad * 2)) * (max - min)
    onChange({ ...point, at: between(points, point.id, ((event.clientX - box.left) / box.width) * length, length), value: Math.round(within(value, min, max)) })
  }
  const keys = (point: Keyframe) => (event: KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>
    if (!Object.hasOwn(by, event.key)) return
    event.preventDefault()
    const [across, up] = by[event.key]!
    onChange({ ...point, at: between(points, point.id, point.at + across, length), value: within(point.value + up, min, max) })
  }
  return (
    <div ref={lane} className="cr-keyframes" role="group" aria-label={label} style={{ height }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden><polyline points={line} /></svg>
      {sorted.map((point) => (
        <button key={point.id} type="button" className="cr-keyframe" aria-label={`${label} ${point.value}${unit} at frame ${point.at}`} aria-pressed={point.id === selected} style={{ left: `${x(point.at)}%`, top: y(point.value) }} onPointerDown={drag(point)} onPointerMove={drag(point)} onKeyDown={keys(point)} onFocus={() => onSelect?.(point.id)} />
      ))}
    </div>
  )
}
