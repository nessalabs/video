export type Kind = "inbox" | "season" | "edit" | "script" | "characters" | "character" | "assets" | "asset" | "aside" | "create"

export type Place = {
  readonly kind: Kind
  readonly season: string | null
  readonly episode: string | null
  readonly open: string | null
  readonly section: string | null
}

export type Tab = { readonly id: number; readonly place: Place; readonly back: readonly Place[]; readonly ahead: readonly Place[] }
export type Desk = { readonly tabs: readonly Tab[]; readonly active: number; readonly next: number }

export type Seasons = readonly { readonly id: string; readonly episodes: readonly string[] }[]

export type DeskEvent =
  | { type: "go"; kind: Kind; season?: string | null; episode?: string; open?: string | null; section?: string | null; inNewTab?: boolean }
  | { type: "season"; season: string | null }
  | { type: "episode"; episode: string | null }
  | { type: "section"; section: string }
  | { type: "new" }
  | { type: "close"; tab: number }
  | { type: "pick"; tab: number }
  | { type: "back" }
  | { type: "forward" }
  | { type: "changed" }

export const inbox: Place = { kind: "inbox", season: null, episode: null, open: null, section: null }
export const needsEpisode = (kind: Kind) => kind === "edit" || kind === "script"
export const needsOpen = (kind: Kind) => kind === "character" || kind === "asset"

export const remembered = 50
const fresh = (id: number, place: Place): Tab => ({ id, place, back: [], ahead: [] })

export const desk = (place: Place = inbox): Desk => ({ tabs: [fresh(1, place)], active: 1, next: 2 })
const front = (now: Desk) => now.tabs.find(({ id }) => id === now.active)!
export const here = (now: Desk): Place => front(now).place
export const same = (one: Place, two: Place) => one.kind === two.kind && one.season === two.season && one.episode === two.episode && one.open === two.open && one.section === two.section

function scoped(place: Place, seasons: Seasons): Place {
  const season = seasons.find(({ id }) => id === place.season) ?? (needsEpisode(place.kind) || place.kind === "season" ? seasons[0] : undefined)
  if (!season) return { ...place, season: null, episode: null }
  const known = place.episode !== null && season.episodes.includes(place.episode)
  if (known) return { ...place, season: season.id, episode: place.kind === "season" ? null : place.episode }
  return { ...place, season: season.id, episode: needsEpisode(place.kind) ? (season.episodes[0] ?? null) : null }
}

const settle = (place: Place, seasons: Seasons) => {
  const at = scoped(place, seasons)
  return needsEpisode(at.kind) && at.episode === null ? { ...at, kind: "season" as const, open: null, section: null } : at
}

const inFront = (now: Desk, tab: Tab): Desk => ({ ...now, tabs: now.tabs.map((one) => (one.id === now.active ? tab : one)) })
const put = (now: Desk, place: Place): Desk => {
  const tab = front(now)
  return same(tab.place, place) ? now : inFront(now, { ...tab, place, back: [...tab.back, tab.place].slice(-remembered), ahead: [] })
}
const add = (now: Desk, place: Place): Desk => ({ tabs: [...now.tabs, fresh(now.next, place)], active: now.next, next: now.next + 1 })

function along(now: Desk, by: "back" | "ahead", seasons: Seasons): Desk {
  const tab = front(now)
  const from = by === "back" ? [...tab.back].reverse() : tab.ahead
  const steps = from.findIndex((place) => !same(settle(place, seasons), tab.place))
  if (steps < 0) return tab[by].length ? inFront(now, { ...tab, [by]: [] }) : now
  const place = settle(from[steps]!, seasons)
  const rest = from.slice(steps + 1)
  return inFront(now, by === "back" ? { ...tab, place, back: rest.reverse(), ahead: [tab.place, ...tab.ahead].slice(0, remembered) } : { ...tab, place, back: [...tab.back, tab.place].slice(-remembered), ahead: rest })
}

export function step(now: Desk, event: DeskEvent, seasons: Seasons): Desk {
  const at = here(now)
  switch (event.type) {
    case "go": {
      const kind = needsOpen(event.kind) && !event.open ? (event.kind === "character" ? "characters" : "assets") : event.kind
      const season = event.episode ? (seasons.find(({ episodes }) => episodes.includes(event.episode!))?.id ?? at.season) : event.season !== undefined ? event.season : at.season
      const episode = event.episode ?? (event.season !== undefined ? null : at.episode)
      const place = settle({ kind, season, episode, open: needsOpen(kind) ? event.open! : null, section: event.section ?? null }, seasons)
      return event.inNewTab ? add(now, place) : put(now, place)
    }
    case "season":
      return put(now, settle({ ...at, season: event.season, episode: null }, seasons))
    case "episode": {
      const season = event.episode === null ? at.season : (seasons.find(({ episodes }) => episodes.includes(event.episode!))?.id ?? at.season)
      return put(now, settle({ ...at, season, episode: event.episode }, seasons))
    }
    case "section":
      return put(now, { ...at, section: event.section })
    case "new":
      return add(now, { ...inbox, season: at.season, episode: at.episode })
    case "pick":
      return now.tabs.some(({ id }) => id === event.tab) ? { ...now, active: event.tab } : now
    case "back":
      return along(now, "back", seasons)
    case "forward":
      return along(now, "ahead", seasons)
    case "changed": {
      const tabs = now.tabs.map((tab) => {
        const place = settle(tab.place, seasons)
        return same(place, tab.place) ? tab : { ...tab, place }
      })
      return tabs.some((tab, i) => tab !== now.tabs[i]) ? { ...now, tabs } : now
    }
    case "close": {
      const index = now.tabs.findIndex(({ id }) => id === event.tab)
      if (index < 0) return now
      const tabs = now.tabs.filter(({ id }) => id !== event.tab)
      if (!tabs.length) return { tabs: [fresh(now.next, { ...inbox, season: at.season, episode: at.episode })], active: now.next, next: now.next + 1 }
      return { ...now, tabs, active: now.active === event.tab ? tabs[Math.min(index, tabs.length - 1)]!.id : now.active }
    }
  }
}
