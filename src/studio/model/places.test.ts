import assert from "node:assert/strict"
import { test } from "node:test"
import { desk, here, inbox, needsEpisode, needsOpen, remembered, same, step, type Desk, type DeskEvent, type Kind, type Place, type Seasons } from "./places.ts"

const seasons: Seasons = [{ id: "s1", episodes: ["a", "b"] }, { id: "s2", episodes: [] }]
const kinds: Kind[] = ["inbox", "season", "edit", "script", "characters", "character", "assets", "asset", "aside", "create"]
const events: DeskEvent[] = [
  ...kinds.flatMap((kind): DeskEvent[] => [{ type: "go", kind }, { type: "go", kind, open: "mara" }]),
  { type: "go", kind: "character", open: "mara", inNewTab: true },
  ...[null, "s1", "s2", "gone"].map((season): DeskEvent => ({ type: "season", season })),
  ...[null, "a", "b", "gone"].map((episode): DeskEvent => ({ type: "episode", episode })),
  { type: "section", section: "story" },
  { type: "go", kind: "script", episode: "b" },
  { type: "go", kind: "season", season: "s2" },
  { type: "new" },
  { type: "back" },
  { type: "forward" },
  { type: "changed" },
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
  if (event.type === "go" && event.season === undefined && !event.episode && here(before).season !== null && here(after).season !== here(before).season) return "the place carries over"
  if (event.type === "go" && event.season === undefined && !event.episode && event.kind !== "season" && here(before).episode !== null && here(after).episode !== here(before).episode) return "the place carries over"
  const others = (now: Desk) => JSON.stringify(now.tabs.filter(({ id }) => id !== before.active && id !== after.active && !(event.type === "close" && id === event.tab)))
  if (others(before) !== others(after)) return "other tabs keep their place"
  return null
}

const forgets = (now: Desk): Desk => ({ ...now, tabs: now.tabs.map((tab) => ({ ...tab, back: [], ahead: [] })) })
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
        next.push(forgets(after))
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
  ["a new tab opens the inbox", (now, event, all) => (event.type === "new" ? { tabs: [...now.tabs, { id: now.next, place: here(now), back: [], ahead: [] }], active: now.next, next: now.next + 1 } : step(now, event, all))],
  ["one tab is always in front", (now, event, all) => (event.type === "close" ? { ...now, tabs: now.tabs.filter(({ id }) => id !== event.tab) } : step(now, event, all))],
  ["an episode belongs to its season", (now, event, all) => (event.type === "season" && here(now).kind === "inbox" ? { ...now, tabs: now.tabs.map((tab) => (tab.id === now.active ? { ...tab, place: { ...tab.place, season: event.season === "gone" ? null : event.season } } : tab)) } : step(now, event, all))],
]
for (const [rule, run] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(run).problem, rule))

const walks: DeskEvent[] = [
  { type: "go", kind: "script", episode: "a" },
  { type: "go", kind: "script", episode: "b" },
  { type: "go", kind: "character", open: "mara" },
  { type: "section", section: "story" },
  { type: "go", kind: "season", season: "s2", inNewTab: true },
  { type: "pick", tab: 1 },
  { type: "back" },
  { type: "forward" },
]
type Trail = { places: Place[]; at: number }

function follow(run: typeof step, depth: number) {
  let walked = 0
  let problem: string | null = null
  const visit = (now: Desk, trails: Record<number, Trail>, left: number) => {
    if (!left || problem) return
    for (const event of walks) {
      const after = run(now, event, seasons)
      const was = trails[now.active]!
      const next = { ...trails }
      if (event.type === "back") next[now.active] = { ...was, at: Math.max(0, was.at - 1) }
      else if (event.type === "forward") next[now.active] = { ...was, at: Math.min(was.places.length - 1, was.at + 1) }
      else if (after.active !== now.active) next[after.active] ??= { places: [here(after)], at: 0 }
      else if (event.type !== "pick" && !same(here(after), here(now))) next[now.active] = { places: [...was.places.slice(0, was.at + 1), here(after)], at: was.at + 1 }
      walked += 1
      for (const tab of after.tabs) {
        const { places, at } = next[tab.id]!
        if (!same(tab.place, places[at]!)) problem ??= "back and forward follow what was seen"
        if (tab.back.length !== at || tab.ahead.length !== places.length - at - 1) problem ??= "each tab remembers its own way"
      }
      if (after.tabs.length < 3) visit(after, next, left - 1)
    }
  }
  visit(desk(), { 1: { places: [inbox], at: 0 } }, depth)
  return { walked, problem }
}

test("back and forward follow exactly what was seen, tab by tab", () => {
  const { walked, problem } = follow(step, 6)
  assert.equal(problem, null)
  assert(walked > 100_000, `${walked} steps`)
})

const lost: [string, typeof step][] = [
  ["back and forward follow what was seen", (now, event, all) => step(now, event.type === "forward" ? { type: "back" } : event, all)],
  ["each tab remembers its own way", (now, event, all) => {
    const after = step(now, event, all)
    return event.type === "go" ? { ...after, tabs: after.tabs.map((tab, i) => ({ ...tab, ahead: now.tabs[i]?.ahead ?? [] })) } : after
  }],
]
for (const [rule, run] of lost) test(`the search notices when it breaks: ${rule}`, () => assert.equal(follow(run, 4).problem, rule))

test("what is gone is passed over, and the way back has an end", () => {
  let now = desk({ kind: "script", season: "s1", episode: "a", open: null, section: null })
  now = step(now, { type: "go", kind: "script", episode: "b" }, seasons)
  now = step(now, { type: "go", kind: "inbox" }, seasons)
  const fewer: Seasons = [{ id: "s1", episodes: ["a"] }]
  now = step(now, { type: "back" }, fewer)
  assert.equal(here(now).episode, "a")
  now = step(now, { type: "back" }, fewer)
  assert.equal(here(now).episode, "a")
  assert.equal(now.tabs[0]!.back.length, 0)
  const shown = step(desk({ kind: "script", season: "s1", episode: "b", open: null, section: null }), { type: "changed" }, fewer)
  assert.equal(here(shown).episode, "a")
  let long = desk()
  for (let i = 0; i < remembered + 20; i++) long = step(long, { type: "go", kind: "character", open: `${i}` }, seasons)
  assert.equal(long.tabs[0]!.back.length, remembered)
})
