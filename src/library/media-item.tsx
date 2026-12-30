import { AudioLines, Captions, CircleAlert } from "lucide-react"
import { MediaFace } from "../making/media-face.tsx"
import { useState, type DragEvent, type PointerEvent } from "react"
import type { Strip } from "../timeline/filmstrip.tsx"
import type { Kind } from "../timeline/model/clips.ts"

export type MediaItemProps = {
  name: string
  kind: Kind
  length: string
  strip?: Strip
  peaks?: readonly number[]
  missing?: boolean
  selected?: boolean
  view?: "grid" | "row"
  onSelect?: () => void
  onAdd?: () => void
  onDragStart?: (event: DragEvent<HTMLElement>) => void
}

export function MediaItem({ name, kind, length, strip, peaks, missing, selected, view = "grid", onSelect, onAdd, onDragStart }: MediaItemProps) {
  const [at, setAt] = useState<number | null>(null)
  const skim = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setAt(Math.min(0.999, Math.max(0, (event.clientX - box.left) / box.width)))
  }
  const cell = strip ? Math.floor((at ?? 0) * strip.frames) : 0
  const Icon = kind === "words" ? Captions : AudioLines
  return (
    <button type="button" className="cr-media" draggable={!!onDragStart && !missing} onDragStart={onDragStart} data-view={view} data-selected={selected || undefined} aria-pressed={!!selected} aria-label={`${name}, ${missing ? "file missing" : length}`} onClick={onSelect} onDoubleClick={onAdd} onKeyDown={(event) => event.key === "Enter" && onAdd?.()}>
      <span className="cr-media-face" data-kind={kind} onPointerMove={strip && skim} onPointerLeave={() => setAt(null)} style={strip && !missing ? { backgroundImage: `url("${strip.src}")`, backgroundSize: `${strip.frames * 100}% 100%`, backgroundPosition: `${(cell / (strip.frames - 1)) * 100}% 0` } : undefined}>
        {missing ? <CircleAlert aria-hidden /> : peaks ? <MediaFace peaks={peaks} /> : !strip && <Icon aria-hidden />}
        {strip && !missing && at !== null && <span className="cr-media-skim" style={{ left: `${at * 100}%` }} />}
      </span>
      <span className="cr-media-name small">{name}</span>
      <span className="cr-media-length small" data-missing={missing || undefined}>{missing ? "File missing" : length}</span>
    </button>
  )
}
