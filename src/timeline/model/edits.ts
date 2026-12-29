import { accepts, end, moved, type ClipSpan, type Shape } from "./clips.ts"

export type NewId = () => string
type ClipOf<S extends Shape> = S["clips"][number]

const piece = <C extends ClipSpan>(clip: C, from: number, to: number, id: string): C => ({
  ...clip,
  id,
  start: from,
  length: to - from,
  sourceStart: clip.sourceLength === null ? 0 : clip.sourceStart + from - clip.start,
})

const changed = <S extends Shape>(shape: S, clips: readonly ClipOf<S>[]): S => ({ ...shape, revision: shape.revision + 1, clips })

export function split<S extends Shape>(shape: S, ids: readonly string[], at: number, newId: NewId): S {
  const cuts = (clip: ClipOf<S>) => ids.includes(clip.id) && accepts(shape, clip, clip.track) && at > clip.start && at < end(clip)
  if (!shape.clips.some(cuts)) return shape
  return changed(shape, shape.clips.flatMap((clip) => (cuts(clip) ? [piece(clip, clip.start, at, clip.id), piece(clip, at, end(clip), newId())] : [clip])))
}

export function remove<S extends Shape>(shape: S, ids: readonly string[]): S {
  const kept = shape.clips.filter((clip) => !ids.includes(clip.id) || !accepts(shape, clip, clip.track))
  return kept.length === shape.clips.length ? shape : changed(shape, kept)
}

export function insert<S extends Shape>(shape: S, clip: ClipOf<S>): S {
  if (!accepts(shape, clip, clip.track)) return shape
  return changed(shape, [...shape.clips, { ...clip, ...moved(shape, clip, clip.start, clip.track) }])
}

export function cut<S extends Shape>(shape: S, from: number, to: number, tracks: readonly string[], newId: NewId): S {
  if (to <= from) return shape
  const by = to - from
  const clips = shape.clips.flatMap((clip): ClipOf<S>[] => {
    if (!tracks.includes(clip.track) || end(clip) <= from) return [clip]
    if (clip.start >= to) return [{ ...clip, start: clip.start - by }]
    const before = clip.start < from ? [piece(clip, clip.start, from, clip.id)] : []
    const after = end(clip) > to ? [{ ...piece(clip, to, end(clip), before.length ? newId() : clip.id), start: from }] : []
    return [...before, ...after]
  })
  return changed(shape, clips)
}

export const shifted = (frame: number, from: number, to: number) => (frame <= from ? frame : frame >= to ? frame - (to - from) : from)
