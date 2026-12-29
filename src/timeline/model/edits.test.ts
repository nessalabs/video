import { packedOrder } from "./clips.ts"
import assert from "node:assert/strict"
import { test } from "node:test"
import { end, type ClipSpan, type Shape } from "./clips.ts"
import { cut, insert, remove, shifted, split } from "./edits.ts"

const names = () => {
  let next = 0
  return () => `new-${(next += 1)}`
}

const shape: Shape = {
  revision: 0,
  tracks: [{ id: "v", kind: "picture" }, { id: "m", kind: "music" }, { id: "x", kind: "picture", locked: true }],
  clips: [
    { id: "a", track: "v", start: 1, length: 4, sourceStart: 2, sourceLength: 9 },
    { id: "b", track: "v", start: 6, length: 5, sourceStart: 0, sourceLength: 5 },
    { id: "m", track: "m", start: 0, length: 12, sourceStart: 0, sourceLength: 12 },
    { id: "x", track: "x", start: 0, length: 6, sourceStart: 0, sourceLength: null },
  ],
}

const footage = (at: Shape, track: string) => {
  const frames: (string | null)[] = Array.from({ length: 20 }, () => null)
  for (const clip of at.clips.filter((candidate) => candidate.track === track)) {
    for (let i = 0; i < clip.length; i += 1) {
      assert.equal(frames[clip.start + i], null, "clips never overlap")
      frames[clip.start + i] = `${original(at, clip)}:${clip.sourceStart + i}`
    }
  }
  return frames
}

const original = (_: Shape, clip: ClipSpan) => `${clip.sourceLength}`

test("cutting a stretch removes exactly those frames and closes the gap", () => {
  for (let from = 0; from < 14; from += 1) {
    for (let to = from + 1; to < 15; to += 1) {
      const next = cut(shape, from, to, ["v"], names())
      const before = footage(shape, "v")
      const expected = [...before.slice(0, from), ...before.slice(to), ...before.slice(from, to).map(() => null)]
      assert.deepEqual(footage(next, "v"), expected)
      assert.deepEqual(footage(next, "m"), footage(shape, "m"))
      assert.equal(new Set(next.clips.map(({ id }) => id)).size, next.clips.length)
      assert.ok(next.clips.every(({ length }) => length > 0))
    }
  }
})

test("splitting changes no frame and names the new half", () => {
  for (let at = 0; at < 14; at += 1) {
    const next = split(shape, ["a", "b", "x"], at, names())
    for (const track of ["v", "m", "x"]) assert.deepEqual(footage(next, track), footage(shape, track))
    const inside = shape.clips.filter((clip) => ["a", "b"].includes(clip.id) && at > clip.start && at < end(clip)).length
    assert.equal(next.clips.length, shape.clips.length + inside)
    assert.equal(next.revision, inside ? 1 : 0)
  }
})

test("a locked track keeps its clips", () => {
  assert.equal(remove(shape, ["x"]), shape)
  assert.equal(insert(shape, { id: "n", track: "x", start: 8, length: 1, sourceStart: 0, sourceLength: null }), shape)
})

test("an added clip takes the nearest free place", () => {
  const next = insert(shape, { id: "n", track: "v", start: 5, length: 3, sourceStart: 0, sourceLength: null })
  assert.equal(next.clips.find(({ id }) => id === "n")?.start, 11)
})

test("marks after a cut move with it and marks inside it land on the seam", () => {
  assert.deepEqual([0, 3, 4, 5, 9].map((frame) => shifted(frame, 3, 5)), [0, 3, 3, 3, 7])
})

test("a packed track puts a dropped clip between its neighbours and keeps the order on a trim", () => {
  const clips = ["a", "b", "c"].map((id, i) => ({ id, track: "p", start: i * 10, length: 10, sourceStart: 0, sourceLength: null }))
  const shape = { revision: 0, tracks: [{ id: "p", kind: "picture" as const, packed: true }], clips }
  assert.deepEqual(packedOrder(shape, { ...clips[0]!, start: 13 }), ["b", "a", "c"])
  assert.deepEqual(packedOrder(shape, { ...clips[2]!, start: 0 }), ["c", "a", "b"])
  assert.deepEqual(packedOrder(shape, { ...clips[1]!, start: 11 }), ["a", "b", "c"])
  assert.deepEqual(packedOrder(shape, { ...clips[0]!, length: 40 }), ["a", "b", "c"])
  assert.deepEqual(packedOrder(shape, { ...clips[1]!, start: 14, length: 6 }), ["a", "b", "c"])
})
