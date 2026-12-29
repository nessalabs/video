import assert from "node:assert/strict"
import { test } from "node:test"
import { desk, here, needsEpisode, needsOpen, step, type Desk, type DeskEvent, type Kind, type Seasons } from "./places.ts"

const seasons: Seasons = [{ id: "s1", episodes: ["a", "b"] }, { id: "s2", episodes: [] }]
const kinds: Kind[] = ["inbox", "season", "edit", "script", "characters", "character", "assets", "asset", "create"]
const events: DeskEvent[] = [
  ...kinds.flatMap((kind): DeskEvent[] => [{ type: "go", kind }, { type: "go", kind, open: "mara" }]),
  { type: "go", kind: "character", open: "mara", inNewTab: true },
  ...[null, "s1", "s2", "gone"].map((season): DeskEvent => ({ type: "season", season })),
  ...[null, "a", "b", "gone"].map((episode): DeskEvent => ({ type: "episode", episode })),
  { type: "section", section: "story" },
  { type: "new" },
  ...[1, 2, 3].flatMap((tab): DeskEvent[] => [{ type: "close", tab }, { type: "pick", tab }]),
]

function broken(before: Desk, event: DeskEvent, after: Desk): string | null {
  if (!after.tabs.some(({ id }) => id === after.active)) return "one tab is always in front"
  if (new Set(after.tabs.map(({ id }) => id)).size !== after.tabs.length) return "tabs are told apart"
  for (const { place } of after.tabs) {
    const season = seasons.find(({ id }) => id === place.season)
    if (place.season !== null && !season) return "a season in view exists"
    if (place.episode !== null && !season?.episodes.includes(place.episode)) return "an episode belongs to its season"
    if (needsEpisode(place.kind) && place.episode === null) return "editing and reading need an episode"
    if (needsOpen(place.kind) !== (place.open !== null)) return "a page of one thing has that thing"
    if (place.kind === "season" && place.season === null) return "a season page has a season"
  }
  if (event.type === "new" && here(after).kind !== "inbox") return "a new tab opens the inbox"
  if (event.type === "new" && (here(after).season !== here(before).season || here(after).episode !== here(before).episode)) return "the place carries over"
  if (event.type === "go" && here(before).season !== null && here(after).season !== here(before).season) return "the place carries over"
  if (event.type === "go" && event.kind !== "season" && here(before).episode !== null && here(after).episode !== here(before).episode) return "the place carries over"
  const others = (now: Desk) => JSON.stringify(now.tabs.filter(({ id }) => id !== before.active && id !== after.active && !(event.type === "close" && id === event.tab)))
  if (others(before) !== others(after)) return "other tabs keep their place"
  return null
}

const key = (now: Desk) => JSON.stringify([now.tabs.map(({ id, place }) => [id - now.tabs[0]!.id, place]), now.active - now.tabs[0]!.id])

function explore(run: typeof step) {
  const seen = new Set<string>()
  let edge = [desk()]
  while (edge.length) {
    const next: Desk[] = []
    for (const now of edge)
      for (const event of events) {
        const after = run(now, event, seasons)
        const problem = broken(now, event, after)
        if (problem) return { states: seen.size, problem }
        if (after.tabs.length > 2 || seen.has(key(after))) continue
        seen.add(key(after))
        next.push(after)
      }
    edge = next
  }
  return { states: seen.size, problem: null }
}

test("every arrangement of tabs keeps the rules", () => {
  const { states, problem } = explore(step)
  assert.equal(problem, null)
  assert(states > 1000, `${states} states`)
})

const faults: [string, typeof step][] = [
  ["a new tab opens the inbox", (now, event, all) => (event.type === "new" ? { tabs: [...now.tabs, { id: now.next, place: here(now) }], active: now.next, next: now.next + 1 } : step(now, event, all))],
  ["one tab is always in front", (now, event, all) => (event.type === "close" ? { ...now, tabs: now.tabs.filter(({ id }) => id !== event.tab) } : step(now, event, all))],
  ["an episode belongs to its season", (now, event, all) => (event.type === "season" && here(now).kind === "inbox" ? { ...now, tabs: now.tabs.map((tab) => (tab.id === now.active ? { ...tab, place: { ...tab.place, season: event.season === "gone" ? null : event.season } } : tab)) } : step(now, event, all))],
]
for (const [rule, run] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(run).problem, rule))
