export type Kind = "inbox" | "season" | "edit" | "script" | "characters" | "character" | "assets" | "asset" | "create"

export type Place = {
  readonly kind: Kind
  readonly season: string | null
  readonly episode: string | null
  readonly open: string | null
  readonly section: string | null
}

export type Tab = { readonly id: number; readonly place: Place }
export type Desk = { readonly tabs: readonly Tab[]; readonly active: number; readonly next: number }

export type Seasons = readonly { readonly id: string; readonly episodes: readonly string[] }[]

export type DeskEvent =
  | { type: "go"; kind: Kind; open?: string | null; section?: string | null; inNewTab?: boolean }
  | { type: "season"; season: string | null }
  | { type: "episode"; episode: string | null }
  | { type: "section"; section: string }
  | { type: "new" }
  | { type: "close"; tab: number }
  | { type: "pick"; tab: number }

export const inbox: Place = { kind: "inbox", season: null, episode: null, open: null, section: null }
export const needsEpisode = (kind: Kind) => kind === "edit" || kind === "script"
export const needsOpen = (kind: Kind) => kind === "character" || kind === "asset"

export const desk = (place: Place = inbox): Desk => ({ tabs: [{ id: 1, place }], active: 1, next: 2 })
export const here = (now: Desk): Place => now.tabs.find(({ id }) => id === now.active)!.place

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

const put = (now: Desk, place: Place): Desk => ({ ...now, tabs: now.tabs.map((tab) => (tab.id === now.active ? { ...tab, place } : tab)) })
const add = (now: Desk, place: Place): Desk => ({ tabs: [...now.tabs, { id: now.next, place }], active: now.next, next: now.next + 1 })

export function step(now: Desk, event: DeskEvent, seasons: Seasons): Desk {
  const at = here(now)
  switch (event.type) {
    case "go": {
      const kind = needsOpen(event.kind) && !event.open ? (event.kind === "character" ? "characters" : "assets") : event.kind
      const place = settle({ ...at, kind, open: needsOpen(kind) ? event.open! : null, section: event.section ?? null }, seasons)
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
    case "close": {
      const index = now.tabs.findIndex(({ id }) => id === event.tab)
      if (index < 0) return now
      const tabs = now.tabs.filter(({ id }) => id !== event.tab)
      if (!tabs.length) return { tabs: [{ id: now.next, place: { ...inbox, season: at.season, episode: at.episode } }], active: now.next, next: now.next + 1 }
      return { ...now, tabs, active: now.active === event.tab ? tabs[Math.min(index, tabs.length - 1)]!.id : now.active }
    }
  }
}
