import assert from "node:assert/strict"
import { test } from "node:test"
import { apply, resting, step, type Drag, type DragEvent, type Step } from "./clip-drag.ts"
import { end, moved, type ClipSpan, type Grip, type Shape } from "./clips.ts"

const clip = (id: string, track: string, start: number, length: number, sourceStart = 0, sourceLength: number | null = null): ClipSpan => ({ id, track, start, length, sourceStart, sourceLength })

const first: Shape = {
  revision: 0,
  tracks: [
    { id: "v1", kind: "picture" },
    { id: "v2", kind: "picture" },
    { id: "a1", kind: "voice" },
    { id: "v3", kind: "picture", locked: true },
    { id: "p1", kind: "words", packed: true },
  ],
  clips: [clip("a", "v1", 1, 2, 1, 4), clip("b", "v1", 4, 2, 0, 2), clip("c", "v2", 2, 3, 1, 5), clip("d", "a1", 0, 2), clip("e", "v3", 0, 1), clip("f", "p1", 0, 2), clip("g", "p1", 2, 2)],
}

const span = 7
const grips: Grip[] = ["body", "start", "end"]
const events: DragEvent[] = [
  ...first.clips.flatMap(({ id }) => grips.map((grip): DragEvent => ({ type: "press", id, grip }))),
  ...["v1", "v2", "a1", "v3", "p1", "nowhere"].flatMap((track) =>
    Array.from({ length: span * 2 + 1 }, (_, i) => i - span).flatMap((by): DragEvent[] => [
      { type: "move", by, track, snapTo: [], reach: 0 },
      { type: "move", by, track, snapTo: [0, 3, 6], reach: 1 },
    ]),
  ),
  { type: "release" },
  { type: "cancel" },
  { type: "changed" },
]

function broken(before: Shape, next: Step, drag: Drag, event: DragEvent): string | null {
  const shown = next.drag.phase === "dragging" ? next.drag.preview : next.commit
  if (shown) {
    const original = before.clips.find(({ id }) => id === shown.id)
    const track = before.tracks.find(({ id }) => id === shown.track)
    if (!original || !track) return "the clip and its track exist"
    if (shown.length < 1) return "a clip keeps at least one frame"
    if (shown.start < 0) return "a clip never starts before zero"
    if (![shown.start, shown.length, shown.sourceStart].every(Number.isInteger)) return "clips sit on whole frames"
    if (shown.sourceLength !== null && (shown.sourceStart < 0 || shown.sourceStart + shown.length > shown.sourceLength)) return "a trim stays inside the footage"
    if (!track.packed && before.clips.some((other) => other.id !== shown.id && other.track === shown.track && other.start < end(shown) && shown.start < end(other))) return "clips never overlap"
    if (track.locked || track.kind !== before.tracks.find(({ id }) => id === original.track)?.kind) return "a clip lands only on an open track of its kind"
    const grip = drag.phase === "resting" ? null : drag.grip
    if (grip === "body" && (shown.length !== original.length || shown.sourceStart !== original.sourceStart)) return "moving never trims"
    if (grip === "start" && end(shown) !== end(original)) return "trimming the start keeps the end"
    if (grip === "start" && original.sourceLength !== null && shown.start - shown.sourceStart !== original.start - original.sourceStart) return "trimming the start keeps the footage in place"
    if (grip === "end" && (shown.start !== original.start || shown.sourceStart !== original.sourceStart)) return "trimming the end keeps the start"
  }
  if (next.commit && event.type !== "release") return "only letting go commits"
  if (next.commit && drag.phase !== "resting" && drag.revision !== before.revision) return "a drag over a changed timeline never commits"
  if (event.type === "cancel" && next.drag.phase !== "resting") return "cancelling always ends the drag"
  if (event.type === "release" && next.drag.phase !== "resting") return "letting go always ends the drag"
  return null
}

function explore(run: typeof step, until?: string) {
  const seen = new Set<string>()
  const failures = new Set<string>()
  let steps = 0
  let frontier: { shape: Shape; drag: Drag; edits: number }[] = [{ shape: first, drag: resting, edits: 0 }]
  while (frontier.length) {
    const nextFrontier: typeof frontier = []
    for (const at of frontier) {
      const visit = (shape: Shape, drag: Drag, edits: number) => {
        const key = JSON.stringify([shape, drag])
        if (seen.has(key)) return
        seen.add(key)
        nextFrontier.push({ shape, drag, edits })
      }
      for (const event of events) {
        steps += 1
        const next = run(at.drag, event, at.shape)
        const failure = broken(at.shape, next, at.drag, event)
        if (failure) {
          failures.add(failure)
          if (failure === until) return { failures: [failure], states: seen.size, steps }
          continue
        }
        if (next.commit) {
          if (at.edits < 1) visit(apply(at.shape, next.commit), next.drag, at.edits + 1)
        } else visit(at.shape, next.drag, at.edits)
      }
      if (at.drag.phase !== "resting" && at.edits < 1) {
        visit({ ...at.shape, revision: at.shape.revision + 1, clips: at.shape.clips.filter(({ id }) => id !== "b") }, at.drag, at.edits + 1)
      }
    }
    frontier = nextFrontier
  }
  return { failures: [...failures], states: seen.size, steps }
}

test("every reachable drag keeps the rules", () => {
  const result = explore(step)
  assert.deepEqual(result.failures, [])
  assert.ok(result.states > 1000, `only ${result.states} states were reached`)
})

const breakages: [string, typeof step][] = [
  ["a drag over a changed timeline never commits", (drag, event, shape) => step(drag.phase === "resting" ? drag : { ...drag, revision: shape.revision }, event, shape).commit ? { drag: resting, commit: drag.phase === "dragging" ? drag.preview : null } : step(drag, event, shape)],
  ["clips never overlap", (drag, event, shape) => (drag.phase !== "resting" && event.type === "move" && drag.grip === "body" ? { drag: { ...drag, phase: "dragging", preview: { ...drag.clip, start: Math.max(0, drag.clip.start + event.by) }, snappedTo: null }, commit: null } : step(drag, event, shape))],
  ["cancelling always ends the drag", (drag, event, shape) => (event.type === "cancel" ? { drag, commit: null } : step(drag, event, shape))],
  ["a clip lands only on an open track of its kind", (drag, event, shape) => step(drag, event, { ...shape, tracks: shape.tracks.map(({ id }) => ({ id, kind: "picture" })) })],
  ["a trim stays inside the footage", (drag, event, shape) => (drag.phase !== "resting" && event.type === "move" && drag.grip === "end" ? { drag: { ...drag, phase: "dragging", preview: { ...drag.clip, length: Math.max(1, drag.clip.length + event.by) }, snappedTo: null }, commit: null } : step(drag, event, shape))],
]

for (const [rule, mutant] of breakages) {
  test(`the search notices when this rule is broken: ${rule}`, () => {
    assert.ok(explore(mutant, rule).failures.includes(rule))
  })
}

test("a moved clip lands on the nearest free place", () => {
  for (const subject of first.clips.filter(({ track }) => !["v3", "p1"].includes(track))) {
    for (const track of ["v1", "v2"].filter(() => subject.track !== "a1")) {
      for (let wanted = -4; wanted < 14; wanted += 1) {
        const others = first.clips.filter((other) => other.track === track && other.id !== subject.id)
        const free = Array.from({ length: 40 }, (_, at) => at).filter((at) => others.every((other) => at + subject.length <= other.start || at >= end(other)))
        const nearest = Math.min(...free.map((at) => Math.abs(at - wanted)))
        assert.equal(Math.abs(moved(first, subject, wanted, track).start - wanted), nearest)
      }
    }
  }
})

test("snapping takes the nearer edge and never forces an illegal place", () => {
  const held = step(resting, { type: "press", id: "a", grip: "body" }, first).drag
  const near = step(held, { type: "move", by: 6, track: "v1", snapTo: [8], reach: 1 }, first).drag
  assert.equal(near.phase === "dragging" && near.preview.start, 8)
  assert.equal(near.phase === "dragging" && near.snappedTo, 8)
  const blocked = step(held, { type: "move", by: 3, track: "v1", snapTo: [5], reach: 1 }, first).drag
  assert.equal(blocked.phase === "dragging" && blocked.snappedTo, null)
})
