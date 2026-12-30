import { newId, second, type Cue, type SoundName } from "./show.ts"

export type SoundKind = "weather" | "boats" | "rooms" | "music"
type Listed = { id: SoundName; name: string; kind: SoundKind; seconds: number; also: string }

export const kinds: readonly { value: SoundKind | "all"; name: string }[] = [{ value: "all", name: "All" }, { value: "weather", name: "Weather" }, { value: "boats", name: "Boats" }, { value: "rooms", name: "Rooms" }, { value: "music", name: "Music" }]

export const library: readonly Listed[] = [
  { id: "waves", name: "Waves", kind: "weather", seconds: 6, also: "sea water ocean shore" },
  { id: "rain", name: "Rain", kind: "weather", seconds: 8, also: "drizzle roof tin drops" },
  { id: "wind", name: "Wind", kind: "weather", seconds: 8, also: "gust storm draught" },
  { id: "thunder", name: "Thunder", kind: "weather", seconds: 4, also: "lightning storm" },
  { id: "gulls", name: "Gulls", kind: "weather", seconds: 6, also: "seagull bird" },
  { id: "foghorn", name: "Foghorn", kind: "boats", seconds: 3, also: "horn ship" },
  { id: "engine", name: "Engine", kind: "boats", seconds: 5, also: "motor boat car" },
  { id: "creak", name: "Rope creak", kind: "boats", seconds: 2.5, also: "rope wood hull" },
  { id: "bell", name: "Bell", kind: "boats", seconds: 1.5, also: "ring chime phone" },
  { id: "steps", name: "Footsteps", kind: "rooms", seconds: 4, also: "walk run feet stairs" },
  { id: "door", name: "Door", kind: "rooms", seconds: 2, also: "slam hinge knock" },
  { id: "clock", name: "Clock", kind: "rooms", seconds: 5, also: "tick watch" },
  { id: "kettle", name: "Kettle", kind: "rooms", seconds: 5, also: "boil steam tea" },
  { id: "fire", name: "Fire", kind: "rooms", seconds: 6, also: "stove crackle flame" },
  { id: "static", name: "Radio static", kind: "rooms", seconds: 4, also: "tv noise signal" },
  { id: "crowd", name: "Crowd", kind: "rooms", seconds: 6, also: "people talking murmur bar" },
  { id: "heart", name: "Heartbeat", kind: "rooms", seconds: 5, also: "pulse" },
  { id: "strings", name: "Low strings", kind: "music", seconds: 12, also: "violin cello tense" },
  { id: "piano", name: "Sparse piano", kind: "music", seconds: 9, also: "keys sad" },
  { id: "drone", name: "Drone", kind: "music", seconds: 10, also: "hum dark" },
]

export const cueFrom = (id: string, at: number, name?: string): Cue => {
  const one = library.find((sound) => sound.id === id)!
  return { id: newId("cue"), name: name ?? one.name, sound: one.id, version: 1, at, length: Math.round(one.seconds * second), volume: one.kind === "music" ? -12 : -8, fade: one.kind === "music" ? 0.5 : 0.2 }
}

export function nearest(text: string): SoundName {
  const words = text.toLowerCase().split(/[^a-z]+/).filter((word) => word.length > 2)
  const score = ({ name, also }: Listed) => words.filter((word) => `${name.toLowerCase()} ${also}`.split(" ").some((known) => known.startsWith(word) || word.startsWith(known))).length
  return library.reduce((best, one) => (score(one) > score(best) ? one : best)).id
}
