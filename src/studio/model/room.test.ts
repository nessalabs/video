import assert from "node:assert/strict"
import { test } from "node:test"
import { arrange, pageWidth, widths, type Shown, type Wanted } from "./room.ts"

const yes = [true, false]
const wants: Wanted[] = yes.flatMap((sides) => yes.flatMap((sections) => yes.flatMap((agent) => (["sides", "agent"] as const).map((latest) => ({ sides, sections, agent, latest })))))
const count = ({ sides, sections, agent }: Shown) => Number(sides) + Number(sections) + Number(agent)

function broken(room: number, wanted: Wanted, shown: Shown): string | null {
  if (!shown.alone && count(shown) && pageWidth(room, shown) < widths.page) return "the page keeps enough room"
  if ((shown.sides && !wanted.sides) || (shown.agent && !wanted.agent) || (shown.sections && !(wanted.sections && shown.sides))) return "nothing opens by itself"
  if ((wanted.sides || wanted.agent) && !shown.sides && !shown.agent) return "something asked for is shown"
  if (wanted[wanted.latest] && !shown[wanted.latest]) return "what was opened last is shown"
  if (shown.alone && count(shown) !== 1) return "one panel takes the page's place"
  if (shown.alone && pageWidth(room, shown) >= widths.page) return "a panel stands beside the page when it can"
  const all: Shown = { sides: wanted.sides, sections: wanted.sides && wanted.sections, agent: wanted.agent, alone: false }
  if (pageWidth(room, all) >= widths.page && count(shown) !== count(all)) return "everything asked for is shown when it fits"
  return null
}

function search(rule: typeof arrange): ReadonlySet<string> {
  const problems = new Set<string>()
  for (let room = 280; room <= 1600; room++) for (const wanted of wants) {
    const problem = broken(room, wanted, rule(room, wanted))
    if (problem) problems.add(problem)
  }
  return problems
}

test("panels stand beside the page at every width, or take its place", () => assert.deepEqual([...search(arrange)], []))

test("more room never hides a panel", () => {
  for (const wanted of wants) for (let room = 280; room < 1600; room++) {
    const [less, more] = [arrange(room, wanted), arrange(room + 1, wanted)]
    if (!less.alone) assert(count(more) >= count(less), `${room} ${JSON.stringify(wanted)}`)
  }
})

test("the search notices each rule broken", () => {
  const breaks: [string, typeof arrange][] = [
    ["the page keeps enough room", (room, wanted) => ({ ...arrange(2000, wanted) })],
    ["nothing opens by itself", (room, wanted) => ({ ...arrange(room, wanted), agent: true, alone: false, sides: false, sections: false })],
    ["something asked for is shown", () => ({ sides: false, sections: false, agent: false, alone: false })],
    ["what was opened last is shown", (room, wanted) => arrange(room, { ...wanted, latest: wanted.latest === "agent" ? "sides" : "agent" })],
    ["a panel stands beside the page when it can", (room, wanted) => (wanted.sides === wanted.agent ? arrange(room, wanted) : { ...arrange(room, wanted), sections: false, alone: true })],
    ["everything asked for is shown when it fits", (room, wanted) => arrange(room, { ...wanted, sections: false })],
  ]
  for (const [rule, wrong] of breaks) assert(search(wrong).has(rule), rule)
})
