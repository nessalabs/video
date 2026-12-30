import assert from "node:assert/strict"
import { test } from "node:test"
import { aimAt, over, ready, step, type Aim, type Recording, type RecordingEvent, type RecordingStep } from "./camera-recording.ts"

const aims: Aim[] = [{ angle: 0, tilt: 0, zoom: 35 }, { angle: 40, tilt: 10, zoom: 50 }]
const times = [0, 1, 2, 3]
const events: RecordingEvent[] = [
  ...["1A", "1B"].flatMap((shot): RecordingEvent[] => [{ type: "start", shot, aim: aims[0]! }, { type: "left", shot }]),
  ...times.flatMap((at) => aims.map((aim): RecordingEvent => ({ type: "moved", at, aim }))),
  ...times.map((at): RecordingEvent => ({ type: "end", at })),
  { type: "keep" },
  { type: "discard" },
  ...[0, 1, 2, 4].map((budget): RecordingEvent => ({ type: "budget", budget })),
]

function broken(before: Recording, event: RecordingEvent, { recording: after, kept }: RecordingStep): string | null {
  if (after.budget < 1) return "a scene has time"
  if (after.phase !== "ready") {
    const at = after.samples.map((sample) => sample.at)
    if (at[0] !== 0) return "a move starts at its first frame"
    if (at.some((one, i) => i > 0 && one <= at[i - 1]!)) return "time only goes forward"
    if (at[at.length - 1]! > after.length) return "the last sample is inside the move"
  }
  if (after.phase === "recorded" && after.length < 1) return "an empty move is never offered"
  if (kept && (event.type !== "keep" || before.phase !== "recorded")) return "only keep changes the shot"
  if (kept && before.phase === "recorded" && kept.shot !== before.shot) return "a move goes to the shot it was recorded on"
  if (event.type === "keep" && before.phase === "recorded" && !kept) return "keep always keeps"
  if (event.type === "left" && before.phase !== "ready" && before.shot === event.shot && after.phase !== "ready") return "leaving a shot ends its recording"
  if (event.type === "budget" && before.phase !== after.phase) return "raising the time never ends a recording"
  if (event.type === "moved" && before.phase === "recording" && after.phase !== "recording") return "running over the time never stops the recording"
  if (event.type === "start" && before.phase === "recorded" && after !== before) return "a move waiting for an answer is never recorded over"
  return null
}

function explore(run: typeof step) {
  const seen = new Set<string>()
  let edge: Recording[] = [ready(2)]
  while (edge.length) {
    const next: Recording[] = []
    for (const now of edge)
      for (const event of events) {
        const after = run(now, event)
        const problem = broken(now, event, after)
        if (problem) return { states: seen.size, problem }
        const key = JSON.stringify(after.recording)
        if (seen.has(key)) continue
        seen.add(key)
        next.push(after.recording)
      }
    edge = next
  }
  return { states: seen.size, problem: null }
}

test("every state of a recording keeps the rules", () => {
  const { states, problem } = explore(step)
  assert.equal(problem, null)
  assert(states > 100, `${states} states`)
})

const faults: [string, typeof step][] = [
  ["only keep changes the shot", (now, event) => (event.type === "end" && now.phase === "recording" ? { recording: ready(now.budget), kept: now } : step(now, event))],
  ["running over the time never stops the recording", (now, event) => (event.type === "moved" && now.phase === "recording" && event.at > now.budget ? { recording: ready(now.budget), kept: null } : step(now, event))],
  ["leaving a shot ends its recording", (now, event) => (event.type === "left" ? { recording: now, kept: null } : step(now, event))],
  ["time only goes forward", (now, event) => (event.type === "moved" && now.phase === "recording" ? { recording: { ...now, length: event.at, samples: [...now.samples, { at: event.at, ...event.aim }] }, kept: null } : step(now, event))],
  ["a move waiting for an answer is never recorded over", (now, event) => (event.type === "start" ? { recording: { phase: "recording", budget: now.budget, shot: event.shot, samples: [{ at: 0, ...event.aim }], length: 0 }, kept: null } : step(now, event))],
]
for (const [rule, run] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(run).problem, rule))

test("going over the time is counted, and raising the time clears it", () => {
  const long = ([{ type: "start", shot: "1A", aim: aims[0]! }, { type: "moved", at: 3, aim: aims[1]! }] as RecordingEvent[]).reduce((now, event) => step(now, event).recording, ready(2))
  assert.equal(over(long), 1)
  assert.equal(over(step(long, { type: "budget", budget: 4 }).recording), 0)
})

test("a recorded move plays back between its samples", () => {
  const samples = [{ at: 0, ...aims[0]! }, { at: 10, ...aims[1]! }]
  assert.deepEqual(aimAt(samples, 5), { angle: 20, tilt: 5, zoom: 42.5 })
  assert.deepEqual({ ...aimAt(samples, 99) }, samples[1])
})
