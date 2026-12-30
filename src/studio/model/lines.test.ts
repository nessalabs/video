import assert from "node:assert/strict"
import { test } from "node:test"
import { kept, step, written, type LinesEvent, type Written } from "./lines.ts"

const eventsFor = ({ lines, at }: Written): LinesEvent[] => {
  const length = lines[at]!.length
  const spans = Array.from({ length: length + 1 }, (_, from) => Array.from({ length: length + 1 - from }, (_, more) => ({ from, to: from + more }))).flat()
  return [
    { type: "typed", text: `${lines[at]!}x`, caret: length + 1 },
    { type: "typed", text: "", caret: 0 },
    { type: "joined" },
    { type: "added" },
    { type: "moved", by: 1 },
    { type: "moved", by: -1 },
    ...spans.flatMap((span): LinesEvent[] => [{ type: "split", ...span }, { type: "pasted", ...span, text: "p\n\nq" }, { type: "pasted", ...span, text: " \n" }]),
  ]
}
const sorted = (lines: readonly string[]) => [...lines].sort().join("|")

function broken(before: Written, event: LinesEvent, after: Written): string | null {
  const { lines, at, caret } = after
  const all = before.lines.join("")
  if (!lines.length || at < 0 || at >= lines.length || caret < 0 || caret > lines[at]!.length) return "the caret is always in a line"
  if (event.type === "split" && (lines.length !== before.lines.length + 1 || caret || lines.join("").length !== all.length - (event.to - event.from))) return "a new line takes what was after the caret"
  if (event.type === "joined" && (lines.join("") !== all || lines.length < before.lines.length - 1)) return "joining loses no words"
  if (event.type === "moved" && sorted(lines) !== sorted(before.lines)) return "moving changes only the order"
  if (event.type === "added" && lines[at] !== "") return "an added line is empty and ready"
  if (event.type === "pasted" && event.text.trim() && (lines.length !== before.lines.length + 1 || !lines[at]!.slice(0, caret).endsWith("q"))) return "each pasted line is a line, and the caret follows the last"
  if (["typed", "split", "pasted"].includes(event.type) && before.lines.some((line, i) => i !== before.at && !lines.includes(line))) return "other lines stay"
  return null
}

function explore(run: typeof step) {
  const seen = new Set<string>()
  let edge = [written([]), written(["ab", "c"])]
  while (edge.length) {
    const next: Written[] = []
    for (const now of edge)
      for (const event of eventsFor(now)) {
        const after = run(now, event)
        const problem = broken(now, event, after)
        if (problem) return { states: seen.size, problem }
        const key = JSON.stringify(after)
        if (after.lines.length > 3 || after.lines.join("").length > 4 || seen.has(key)) continue
        seen.add(key)
        next.push(after)
      }
    edge = next
  }
  return { states: seen.size, problem: null }
}

test("writing, splitting, joining, pasting and moving keep every word", () => {
  const { states, problem } = explore(step)
  assert.equal(problem, null)
  assert(states > 2000, `${states} states`)
})

const faults: [string, typeof step][] = [
  ["joining loses no words", (now, event) => (event.type === "joined" && now.at ? { lines: now.lines.filter((_, i) => i !== now.at), at: now.at - 1, caret: 0 } : step(now, event))],
  ["the caret is always in a line", (now, event) => (event.type === "moved" ? { ...now, at: now.at + event.by } : step(now, event))],
  ["a new line takes what was after the caret", (now, event) => (event.type === "split" ? { lines: [...now.lines, ""], at: now.lines.length, caret: 0 } : step(now, event))],
]
for (const [rule, run] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(run).problem, rule))

test("nothing written keeps nothing", () => {
  assert.deepEqual(kept(written([])), [])
  assert.deepEqual(kept(step(written(["a"]), { type: "typed", text: "", caret: 0 })), [])
  assert.deepEqual(kept(step(written(["a"]), { type: "added" })), ["a", ""])
})
