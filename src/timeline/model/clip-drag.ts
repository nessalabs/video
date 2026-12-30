import { accepts, end, moved, snap, trimmedEnd, trimmedStart, type ClipSpan, type Grip, type Shape } from "./clips.ts"

export type Drag =
  | { readonly phase: "resting" }
  | { readonly phase: "held"; readonly clip: ClipSpan; readonly grip: Grip; readonly revision: number }
  | {
      readonly phase: "dragging"
      readonly clip: ClipSpan
      readonly grip: Grip
      readonly revision: number
      readonly preview: ClipSpan
      readonly snappedTo: number | null
    }

export type DragEvent =
  | { readonly type: "press"; readonly id: string; readonly grip: Grip }
  | { readonly type: "move"; readonly by: number; readonly track: string; readonly snapTo: readonly number[]; readonly reach: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" }
  | { readonly type: "changed" }

export type Step = { readonly drag: Drag; readonly commit: ClipSpan | null }

export const resting: Drag = { phase: "resting" }

const stay = (drag: Drag): Step => ({ drag, commit: null })

const same = (a: ClipSpan, b: ClipSpan) =>
  a.track === b.track && a.start === b.start && a.length === b.length && a.sourceStart === b.sourceStart

function place(shape: Shape, clip: ClipSpan, grip: Grip, by: number, track: string): ClipSpan {
  if (grip === "body") return moved(shape, clip, clip.start + by, track)
  return grip === "start" ? trimmedStart(shape, clip, clip.start + by) : trimmedEnd(shape, clip, end(clip) + by)
}

function edges(clip: ClipSpan, grip: Grip): number[] {
  if (grip === "body") return [clip.start, end(clip)]
  return [grip === "start" ? clip.start : end(clip)]
}

function placeSnapped(shape: Shape, clip: ClipSpan, grip: Grip, event: Extract<DragEvent, { type: "move" }>) {
  const free = place(shape, clip, grip, event.by, event.track)
  let nearest: { by: number; at: number } | null = null
  for (const edge of edges(clip, grip)) {
    const target = snap(edge + event.by, event.snapTo, event.reach)
    if (target === null) continue
    const by = target - edge
    if (!nearest || Math.abs(by - event.by) < Math.abs(nearest.by - event.by)) nearest = { by, at: target }
  }
  if (!nearest) return { preview: free, snappedTo: null }
  const preview = place(shape, clip, grip, nearest.by, event.track)
  return edges(preview, grip).includes(nearest.at) ? { preview, snappedTo: nearest.at } : { preview: free, snappedTo: null }
}

export function step(held: Drag, event: DragEvent, shape: Shape): Step {
  const drag = held.phase !== "resting" && held.revision !== shape.revision ? resting : held
  if (event.type === "press") {
    if (drag.phase !== "resting") return stay(drag)
    const clip = shape.clips.find((candidate) => candidate.id === event.id)
    if (!clip || !accepts(shape, clip, clip.track)) return stay(drag)
    return stay({ phase: "held", clip, grip: event.grip, revision: shape.revision })
  }
  if (drag.phase === "resting") return stay(drag)
  if (event.type === "cancel") return stay(resting)
  if (event.type === "changed") return stay(drag)
  if (event.type === "move") {
    const { clip, grip, revision } = drag
    return stay({ phase: "dragging", clip, grip, revision, ...placeSnapped(shape, clip, grip, event) })
  }
  return { drag: resting, commit: drag.phase === "dragging" && !same(drag.preview, drag.clip) ? drag.preview : null }
}

export const apply = (shape: Shape, commit: ClipSpan): Shape => ({
  ...shape,
  revision: shape.revision + 1,
  clips: shape.clips.map((clip) => (clip.id === commit.id ? commit : clip)),
})
