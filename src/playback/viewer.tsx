import { useRef, type PointerEvent, type ReactNode } from "react"

export type Box = { x: number; y: number; width: number; height: number }
type Corner = "nw" | "ne" | "sw" | "se"

export type ViewerProps = {
  aspect: number
  label?: string
  children: ReactNode
  guides?: boolean
  box?: Box
  boxLabel?: string
  onBox?: (box: Box) => void
  onSettled?: () => void
}

const corners: Corner[] = ["nw", "ne", "sw", "se"]

export function scaled(box: Box, corner: Corner, dx: number): Box {
  const grow = corner.endsWith("e") ? dx : -dx
  const width = Math.max(0.04, box.width + grow)
  const height = box.height * (width / box.width)
  return {
    width,
    height,
    x: corner.endsWith("e") ? box.x : box.x + box.width - width,
    y: corner.startsWith("s") ? box.y : box.y + box.height - height,
  }
}

const percent = (n: number) => `${n * 100}%`

export function Viewer({ aspect, label = "Picture", children, guides, box, boxLabel = "Selected picture", onBox, onSettled }: ViewerProps) {
  const picture = useRef<HTMLDivElement>(null)
  const held = useRef<{ x: number; y: number; box: Box; corner: Corner | null } | null>(null)
  const press = (corner: Corner | null) => (event: PointerEvent<HTMLElement>) => {
    if (!box || !onBox || event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    held.current = { x: event.clientX, y: event.clientY, box, corner }
  }
  const move = (event: PointerEvent<HTMLElement>) => {
    const from = held.current
    const size = picture.current?.getBoundingClientRect()
    if (!from || !size) return
    event.stopPropagation()
    const dx = (event.clientX - from.x) / size.width
    const dy = (event.clientY - from.y) / size.height
    onBox?.(from.corner ? scaled(from.box, from.corner, dx) : { ...from.box, x: from.box.x + dx, y: from.box.y + dy })
  }
  const drop = () => {
    if (held.current) onSettled?.()
    held.current = null
  }
  const grab = (corner: Corner | null) => ({ onPointerDown: press(corner), onPointerMove: move, onPointerUp: drop, onPointerCancel: drop })
  const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>
  return (
    <div className="cr-viewer" role="group" aria-label={label} style={{ "--aspect": aspect } as object}>
      <div className="cr-picture" ref={picture}>
        {children}
        {guides && <div className="cr-guides" aria-hidden />}
        {box && (
          <div
            className="cr-box"
            role="group"
            aria-label={boxLabel}
            tabIndex={0}
            style={{ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) }}
            onKeyDown={(event) => {
              const by = Object.hasOwn(nudge, event.key) ? nudge[event.key] : undefined
              if (!by) return
              event.preventDefault()
              const step = event.shiftKey ? 0.02 : 0.002
              onBox?.({ ...box, x: box.x + by[0] * step, y: box.y + by[1] * step })
            }}
            {...grab(null)}
          >
            {corners.map((corner) => <span key={corner} className="cr-handle" data-corner={corner} {...grab(corner)} />)}
          </div>
        )}
      </div>
    </div>
  )
}
