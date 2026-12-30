import { useRef, type KeyboardEvent, type PointerEvent } from "react"

export type DividerProps = { label: string; size: number; min: number; max: number; onSize: (size: number) => void; direction: "across" | "down"; grows: 1 | -1; normal?: number }

export function Divider({ label, size, min, max, onSize, direction, grows, normal }: DividerProps) {
  const held = useRef<{ from: number; size: number } | null>(null)
  const set = (to: number) => onSize(Math.round(Math.min(max, Math.max(min, to))))
  const at = (event: PointerEvent) => (direction === "across" ? event.clientX : event.clientY)
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -8, ArrowUp: -8, ArrowRight: 8, ArrowDown: 8 } as Record<string, number>
    if (!Object.hasOwn(by, event.key)) return
    event.preventDefault()
    event.stopPropagation()
    set(size + by[event.key]! * grows)
  }
  return (
    <div
      className="cr-divider"
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={direction === "across" ? "vertical" : "horizontal"}
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      data-direction={direction}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        held.current = { from: at(event), size }
      }}
      onPointerMove={(event) => held.current && set(held.current.size + (at(event) - held.current.from) * grows)}
      onLostPointerCapture={() => (held.current = null)}
      onDoubleClick={() => normal !== undefined && set(normal)}
      onKeyDown={keys}
    />
  )
}
