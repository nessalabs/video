import assert from "node:assert/strict"
import { test } from "node:test"
import { heardNow, soundsAt, type Heard, type Playing } from "./sound.ts"

const cue: Heard = { id: "a", sound: "waves", version: 1, start: 10, length: 20, volume: 0, fade: 0 }
const edits: readonly (readonly Heard[])[] = [
  [cue], [], [{ ...cue, volume: -6 }], [{ ...cue, version: 2 }], [{ ...cue, sound: "rain" }], [{ ...cue, start: 12 }], [{ ...cue, length: 8 }], [{ ...cue, fade: 1 }], [cue, { ...cue, id: "b" }],
]

test("what is heard is always exactly the sounds under the playhead", () => {
  for (const before of edits) for (const after of edits) for (const frame of [5, 10, 15, 19, 29, 30]) for (const off of [[], ["a"]]) {
    const live = new Set<Heard>()
    let started = 0
    const start = (one: Heard): Playing => {
      started += 1
      live.add(one)
      return { stop: () => live.delete(one) }
    }
    const going = new Map<string, Playing>()
    heardNow(going, soundsAt(before, 15), start)
    const same = [...live]
    started = 0
    heardNow(going, soundsAt(after, frame, off), start)
    const wanted = after.filter((one) => frame >= one.start && frame < one.start + one.length && !off.includes(one.id))
    assert.deepEqual([...live].sort((a, b) => (a.id < b.id ? -1 : 1)), wanted)
    if (before === after && frame === 15 && !off.length) assert.equal(started, 0, `${same.length} kept`)
    heardNow(going, new Map(), start)
    assert.equal(live.size, 0)
  }
})
