export type Kind = "picture" | "voice" | "music" | "words"

export type ClipSpan = {
  readonly id: string
  readonly track: string
  readonly start: number
  readonly length: number
  readonly sourceStart: number
  readonly sourceLength: number | null
}

export type TrackShape = { readonly id: string; readonly kind: Kind; readonly locked?: boolean }

export type Shape<C extends ClipSpan = ClipSpan> = {
  readonly revision: number
  readonly tracks: readonly TrackShape[]
  readonly clips: readonly C[]
}

export type Grip = "body" | "start" | "end"

export const end = (clip: ClipSpan) => clip.start + clip.length

const neighbours = (shape: Shape, clip: ClipSpan, track: string) =>
  shape.clips.filter((other) => other.track === track && other.id !== clip.id).sort((a, b) => a.start - b.start)

type Gap = { from: number; to: number }

function gaps(shape: Shape, clip: ClipSpan, track: string): Gap[] {
  const out: Gap[] = []
  let from = 0
  for (const other of neighbours(shape, clip, track)) {
    if (other.start - from >= clip.length) out.push({ from, to: other.start - clip.length })
    from = Math.max(from, end(other))
  }
  out.push({ from, to: Infinity })
  return out
}

export function accepts(shape: Shape, clip: ClipSpan, track: string): boolean {
  const from = shape.tracks.find((row) => row.id === clip.track)
  const to = shape.tracks.find((row) => row.id === track)
  return !!from && !!to && from.kind === to.kind && !from.locked && !to.locked
}

export function moved(shape: Shape, clip: ClipSpan, wanted: number, track: string): ClipSpan {
  const landing = accepts(shape, clip, track) ? track : clip.track
  let best = Infinity
  let distance = Infinity
  for (const gap of gaps(shape, clip, landing)) {
    const start = Math.min(Math.max(wanted, gap.from), gap.to)
    if (Math.abs(start - wanted) < distance) {
      best = start
      distance = Math.abs(start - wanted)
    }
  }
  return { ...clip, track: landing, start: best }
}

export function trimmedStart(shape: Shape, clip: ClipSpan, wanted: number): ClipSpan {
  const before = neighbours(shape, clip, clip.track).filter((other) => end(other) <= clip.start).at(-1)
  const media = clip.sourceLength === null ? 0 : clip.start - clip.sourceStart
  const start = Math.min(Math.max(wanted, before ? end(before) : 0, media, 0), end(clip) - 1)
  const by = start - clip.start
  return { ...clip, start, length: clip.length - by, sourceStart: clip.sourceLength === null ? 0 : clip.sourceStart + by }
}

export function trimmedEnd(shape: Shape, clip: ClipSpan, wanted: number): ClipSpan {
  const after = neighbours(shape, clip, clip.track).find((other) => other.start >= end(clip))
  const media = clip.sourceLength === null ? Infinity : clip.start + clip.sourceLength - clip.sourceStart
  const to = Math.max(Math.min(wanted, after ? after.start : Infinity, media), clip.start + 1)
  return { ...clip, length: to - clip.start }
}

export function snap(value: number, targets: readonly number[], reach: number): number | null {
  let best: number | null = null
  for (const target of targets) {
    if (Math.abs(target - value) <= reach && (best === null || Math.abs(target - value) < Math.abs(best - value))) best = target
  }
  return best
}

export function visible<C extends ClipSpan>(clips: readonly C[], from: number, to: number): C[] {
  return clips.filter((clip) => end(clip) >= from && clip.start <= to)
}
