import assert from "node:assert/strict"
import { test } from "node:test"
import { noAsks, showing, step, type Asks, type Option } from "./ask.ts"

const ids = ["a", "b"]
const texts = ["", "x", "y"]
const answerTo = (turn: number, question: string): readonly Option[] => [[{ kind: "text", text: `${turn}${question}`, who: null, ref: null }]]
type Sent = { id: string; turn: number; question: string }
type World = { asks: Asks; texts: Record<string, string>; sent: readonly Sent[]; gone: readonly string[] }

function broken(now: World, before: World, move: string): string | null {
  for (const id of ids) {
    const shown = showing(now.asks, id, now.texts[id]!)
    const latest = now.sent.filter((one) => one.id === id).pop()
    if (shown.phase === "offered") {
      if (shown.options[0]![0]!.text !== `${latest?.turn}${now.texts[id]}`) return "options answer the question as it reads, from the last time it was asked"
      if (now.gone.includes(id)) return "a question that was taken away stays away"
    }
    if (move === `ask ${id}` && now.texts[id] && shown.phase !== "thinking") return "asking always waits for a new answer"
    if (!now.texts[id] && shown.phase !== "writing") return "an empty question is not asked"
    if (!move.endsWith(id) && now.asks.by[id] !== before.asks.by[id]) return "one question leaves the others alone"
  }
  return null
}

function explore(apply: typeof step) {
  const seen = new Set<string>()
  let edge: World[] = [{ asks: noAsks, texts: { a: "", b: "" }, sent: [], gone: [] }]
  while (edge.length) {
    const next: World[] = []
    for (const now of edge) {
      const moves: [string, World][] = ids.flatMap((id): [string, World][] => {
        const asked = apply(now.asks, { type: "ask", id, question: now.texts[id]! })
        const turn = asked.by[id]?.turn ?? 0
        return [
          ...texts.map((text): [string, World] => [`write ${id}`, { ...now, texts: { ...now.texts, [id]: text } }]),
          [`ask ${id}`, { ...now, asks: asked, sent: asked === now.asks ? now.sent : [...now.sent, { id, turn, question: now.texts[id]! }], gone: asked === now.asks ? now.gone : now.gone.filter((one) => one !== id) }],
          [`forget ${id}`, { ...now, asks: apply(now.asks, { type: "forget", id }), gone: [...new Set([...now.gone, id])] }],
        ]
      })
      for (const { id, turn, question } of now.sent) moves.push([`answer ${id}`, { ...now, asks: apply(now.asks, { type: "answer", id, turn, options: answerTo(turn, question) }) }])
      for (const [move, after] of moves) {
        const problem = broken(after, now, move)
        if (problem) return { problem, states: seen.size }
        const key = JSON.stringify(after)
        if (after.sent.length > 3 || seen.has(key)) continue
        seen.add(key)
        next.push(after)
      }
    }
    edge = next
  }
  return { problem: null, states: seen.size }
}

test("every order of writing, asking, answering and taking away keeps the rules", () => {
  const { problem, states } = explore(step)
  assert.equal(problem, null)
  assert(states > 2000, `${states} states`)
})

const faults: [string, typeof step][] = [
  ["options answer the question as it reads, from the last time it was asked", (now, event) => (event.type === "answer" && now.by[event.id] ? { ...now, by: { ...now.by, [event.id]: { ...now.by[event.id]!, options: event.options } } } : step(now, event))],
  ["a question that was taken away stays away", (now, event) => (event.type === "forget" ? now : step(now, event))],
  ["asking always waits for a new answer", (now, event) => (event.type === "ask" && now.by[event.id]?.options ? now : step(now, event))],
  ["one question leaves the others alone", (now, event) => (event.type === "forget" ? { ...now, by: {} } : step(now, event))],
]
for (const [rule, fault] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(fault).problem, rule))
test("a turn is never used twice, so a late answer cannot land on a new question", () => {
  const reused: typeof step = (now, event) => (event.type === "ask" ? { ...step(now, event), ...(now.by[event.id] ? {} : { by: { ...now.by, [event.id]: { turn: 1, question: event.question.trim(), options: null } } }) } : step(now, event))
  assert.notEqual(explore(reused).problem, null)
})
