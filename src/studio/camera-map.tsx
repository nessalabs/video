import { useRef, type KeyboardEvent, type PointerEvent } from "react"

export type MapPerson = { id: string; name: string; x: number; z: number; turn: number }
export type CameraMapProps = { people: readonly MapPerson[]; on: { x: number; z: number }; angle: number; distance: number; zoom: number; to?: { angle: number; distance: number }; onMove: (to: { angle: number; distance: number }) => void; onSettled?: () => void; reach?: number }

const radians = Math.PI / 180

export function CameraMap({ people, on, angle, distance, zoom, to, onMove, onSettled, reach = 7 }: CameraMapProps) {
  const box = useRef<SVGSVGElement>(null)
  const wide = 200
  const tall = 144
  const scale = 17
  const ring = tall / 2 - 10
  const place = (x: number, z: number) => ({ x: wide / 2 + (x - on.x) * scale, y: tall / 2 + (z - on.z) * scale })
  const middle = { x: wide / 2, y: tall / 2 }
  const camera = (at: { angle: number; distance: number }) => {
    const far = ring * Math.sqrt(Math.min(1, at.distance / reach))
    return { x: middle.x + Math.sin(at.angle * radians) * far, y: middle.y + Math.cos(at.angle * radians) * far }
  }
  const here = camera({ angle, distance })
  const spread = Math.atan(18 / zoom)
  const facing = Math.atan2(middle.y - here.y, middle.x - here.x)
  const ray = (by: number) => `${here.x + Math.cos(facing + by) * 240},${here.y + Math.sin(facing + by) * 240}`
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const size = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - size.left) / size.width) * wide - middle.x
    const y = ((event.clientY - size.top) / size.height) * tall - middle.y
    onMove({ angle: Math.round(Math.atan2(x, y) / radians), distance: Math.round(Math.min(reach, Math.max(0.8, reach * (Math.hypot(x, y) / ring) ** 2)) * 10) / 10 })
  }
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] } as Record<string, [number, number]>
    if (!Object.hasOwn(by, event.key)) return
    event.preventDefault()
    event.stopPropagation()
    onMove({ angle: angle + by[event.key]![0], distance: Math.round(Math.min(reach, Math.max(0.8, distance + by[event.key]![1])) * 10) / 10 })
    onSettled?.()
  }
  const end = to && camera(to)
  return (
    <svg
      ref={box}
      className="cr-map"
      viewBox={`0 0 ${wide} ${tall}`}
      role="slider"
      tabIndex={0}
      aria-label="Where the camera stands"
      aria-valuenow={angle}
      aria-valuemin={-180}
      aria-valuemax={180}
      aria-valuetext={`${angle}° round, ${distance} m away`}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.focus()
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }}
      onPointerMove={move}
      onPointerUp={onSettled}
      onKeyDown={keys}
    >
      <polygon className="cr-map-view" points={`${here.x},${here.y} ${ray(-spread)} ${ray(spread)}`} />
      {end && <path className="cr-map-path" d={`M${here.x},${here.y} L${end.x},${end.y}`} />}
      {people.map((person) => {
        const at = place(person.x, person.z)
        return (
          <g key={person.id} transform={`translate(${at.x} ${at.y})`}>
            <path className="cr-map-face" d="M-3,3 L0,9.5 L3,3 Z" transform={`rotate(${-person.turn})`} />
            <circle className="cr-map-person" r="4" />
            <text y="-8">{person.name}</text>
          </g>
        )
      })}
      <g transform={`translate(${here.x} ${here.y}) rotate(${facing / radians})`}>
        <circle className="cr-map-grab" r="12" />
        <path className="cr-map-camera" d="M-7,-4.5 h9 v9 h-9 Z M3,-1.5 L7.5,-4.5 V4.5 L3,1.5 Z" />
      </g>
    </svg>
  )
}
