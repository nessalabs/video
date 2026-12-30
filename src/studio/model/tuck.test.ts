import assert from "node:assert/strict"
import { test } from "node:test"
import { step, travel, untucked, type Tuck, type TuckEvent } from "./tuck.ts"

const tops = [0, 10, 23, 24, 30, 48, 60]
const on = [true, false]
const events: TuckEvent[] = [
  ...tops.flatMap((top): TuckEvent[] => [{ type: "scrolled", top }, { type: "moved", top }]),
  ...on.flatMap((on): TuckEvent[] => [{ type: "needed", on }, { type: "focused", on }]),
  { type: "idle" },
  { type: "opened" },
]

function broken(before: Tuck, event: TuckEvent, after: Tuck): string | null {
  if (after.needed && after.tucked) return "written words never hide"
  const hid = !before.tucked && after.tucked
  const came = before.tucked && !after.tucked
  if (event.type === "idle" && before.focused && hid) return "it stays while someone is in it"
  if (event.type === "idle" && !before.focused && !before.needed && !after.tucked) return "left alone, it tucks away"
  if (event.type === "opened" && after.tucked) return "opening it opens it"
  if (event.type === "scrolled") {
    const by = event.top - before.from
    if (Math.abs(by) < travel && (hid || came)) return "a small scroll changes nothing"
    if (by >= travel && !before.needed && !after.tucked) return "scrolling down tucks it away"
    if (by <= -travel && after.tucked && !before.waits) return "scrolling up brings it back"
    if (before.waits && came) return "one that waits comes only when asked"
  }
  if ((event.type === "moved" || event.type === "focused") && (hid || came)) return "only a person's scroll moves it"
  return null
}

function search(rule: typeof step): { problems: ReadonlySet<string>; seen: number } {
  const problems = new Set<string>()
  const queue: Tuck[] = [untucked, { ...untucked, waits: true, tucked: true }]
  const seen = new Set(queue.map((one) => JSON.stringify(one)))
  for (const now of queue) for (const event of events) {
    const next = rule(now, event)
    const problem = broken(now, event, next)
    if (problem) problems.add(problem)
    const key = JSON.stringify(next)
    if (!seen.has(key)) {
      seen.add(key)
      queue.push(next)
    }
  }
  return { problems, seen: seen.size }
}

test("a floating box follows its rules in every state it can reach", () => {
  const { problems, seen } = search(step)
  assert.deepEqual([...problems], [])
  assert.equal(seen, tops.length * 12)
})

test("the search notices each rule broken", () => {
  const breaks: [string, typeof step][] = [
    ["written words never hide", (now, event) => (event.type === "idle" ? { ...now, tucked: true } : step(now, event))],
    ["it stays while someone is in it", (now, event) => (event.type === "idle" && !now.needed ? { ...now, tucked: true } : step(now, event))],
    ["left alone, it tucks away", (now, event) => (event.type === "idle" ? now : step(now, event))],
    ["opening it opens it", (now, event) => (event.type === "opened" ? now : step(now, event))],
    ["a small scroll changes nothing", (now, event) => (event.type === "scrolled" ? { ...now, from: event.top, tucked: event.top > now.from && !now.needed } : step(now, event))],
    ["scrolling down tucks it away", (now, event) => (event.type === "scrolled" ? { ...now, from: event.top } : step(now, event))],
    ["scrolling up brings it back", (now, event) => (event.type === "scrolled" ? { ...step(now, event), tucked: now.tucked || step(now, event).tucked } : step(now, event))],
    ["one that waits comes only when asked", (now, event) => (event.type === "scrolled" ? step({ ...now, waits: false }, event) : step(now, event))],
    ["only a person's scroll moves it", (now, event) => (event.type === "moved" ? step(now, { type: "scrolled", top: event.top }) : step(now, event))],
  ]
  for (const [rule, wrong] of breaks) assert(search(wrong).problems.has(rule), rule)
})
