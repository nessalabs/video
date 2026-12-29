import { drafted } from "../../src/studio/model/shot-life.ts"
import type { Hour, Look, Mood, Pose, SetName, Standing } from "../stage/types.ts"
import { characterOf, firstName, newId, second, type AssetKind, type Asset, type Character, type Scene, type Shot, type Show, type Season } from "./show.ts"

const has = (text: string, words: string) => new RegExp(`\\b(${words})\\b`).test(text)
const colours: Record<string, string> = { red: "#9c2f2a", yellow: "#d6a022", green: "#4f6d45", blue: "#33566b", navy: "#1f2d44", black: "#1c1d20", white: "#dcd8cd", grey: "#6c7276", gray: "#6c7276", brown: "#6a4a32", orange: "#c5642a", purple: "#5a4270", pink: "#b56a7c", cream: "#d6c8a6" }
const colourIn = (text: string) => Object.keys(colours).find((name) => has(text, name))

export function draftScenes(show: Show, text: string): Scene[] {
  const sentences = text.split(/(?<=[.!?])\s+/).map((one) => one.trim()).filter(Boolean)
  return sentences.map((sentence) => {
    const lower = sentence.toLowerCase()
    const set: SetName = has(lower, "boat|sea|water|dives?|wreck|sail\\w*") ? "boat" : has(lower, "radio|office|letter|offer|phone|calls?") ? "radio room" : has(lower, "pier|harbou?r|dock|light|lighthouse|auction|town|everyone") ? "pier" : "kitchen"
    const hour: Hour = has(lower, "night") ? "night" : has(lower, "dawn|morning") ? "dawn" : has(lower, "day|noon") ? "day" : set === "boat" ? "dawn" : "dusk"
    const named = show.characters.filter((one) => has(lower.replaceAll("@", ""), firstName(one).toLowerCase()))
    const cast = (named.length ? named : show.characters.slice(0, 1)).slice(0, 3)
    const mood: Mood = has(lower, "angry|blames?|fight\\w*") ? "angry" : has(lower, "lies?|afraid|doubles|threat\\w*") ? "worried" : has(lower, "sorry|dead|funeral|loses?") ? "sad" : "calm"
    const pose: Pose = has(lower, "points?|blames?") ? "point" : has(lower, "walks?|arrives?|returns?|comes?") ? "walk" : "stand"
    const people: Standing[] = cast.map((one, i) => ({ who: one.id, x: (i - (cast.length - 1) / 2) * 1.15, z: set === "kitchen" ? 0.9 : 0.4, turn: cast.length > 1 ? (i === 0 ? 40 : -40) : 10, pose: i === 0 ? pose : "stand", mood: i === 0 ? mood : "calm", facing: cast.length > 1 ? cast[i === 0 ? 1 : 0]!.id : null }))
    const shot = (what: string, seconds: number, camera: Shot["picture"]["camera"]): Shot => ({ id: newId("shot"), what, length: Math.round(seconds * second), picture: { set, hour, people, camera, grade: { warmth: 0, contrast: 0, style: "film" } }, line: null, life: drafted, cut: { kind: "cut", length: 0 } })
    const lead = cast[0]
    return {
      id: newId("scene"),
      name: { kitchen: "Boathouse kitchen", pier: "The pier", "radio room": "Radio room", boat: "On the water", studio: "Studio" }[set],
      what: sentence.replaceAll("@", ""),
      budget: 8 * second,
      notes: [],
      effects: [],
      shots: [shot("Where we are", 3.5, { angle: 16, tilt: 5, distance: 4.8, zoom: 34, on: null, move: "push in" }), ...(lead ? [shot(`${firstName(lead)}, close`, 2.5, { angle: -20, tilt: 1, distance: 1.7, zoom: 52, on: lead.id, move: "still" })] : [])],
    }
  })
}

export type Made = { kind: "Character" | AssetKind; name: string; what: string; look: Look; draws: Asset["draws"]; parts: Record<string, string>; sound?: Asset["sound"] }

const plain: Look = { height: 1.72, build: 1, skin: "#c08d6c", hair: "short", hairColour: "#2b1f1a", beard: 0, wear: { top: "jumper", topColour: "#6c7276", legsColour: "#2b323c", shoesColour: "#2a211b", extras: [], scarfColour: "#a9682f" } }
const fresh: Made = { kind: "Prop", name: "", what: "", look: plain, draws: null, parts: {} }

export function shapeLook(look: Look, text: string): Look {
  const lower = text.toLowerCase()
  const wear = { ...look.wear }
  const extras = new Set(wear.extras)
  const next = { ...look }
  const near = (thing: string) => new RegExp(`\\b(${Object.keys(colours).join("|")})\\s+(\\w+\\s+)?(${thing})\\b`).exec(lower)?.[1]
  if (has(lower, "tall")) next.height = 1.88
  if (has(lower, "short|small|little") && !has(lower, "short hair")) next.height = 1.56
  if (has(lower, "taller")) next.height = Math.min(2, look.height + 0.08)
  if (has(lower, "shorter")) next.height = Math.max(1.35, look.height - 0.08)
  if (has(lower, "thin|slim|skinny")) next.build = 0.86
  if (has(lower, "broad|heavy|big|stocky")) next.build = 1.2
  if (has(lower, "old|elderly|grandad|grandfather|grandmother|sixty|seventy")) next.hairColour = "#b9b4aa"
  if (has(lower, "beard|bearded")) next.beard = has(lower, "no beard|without a beard") ? 0 : 0.8
  if (has(lower, "long hair")) next.hair = "long"
  if (has(lower, "bob")) next.hair = "bob"
  if (has(lower, "bun")) next.hair = "bun"
  if (has(lower, "ponytail|hair tied")) next.hair = "tied"
  if (has(lower, "short hair")) next.hair = "short"
  if (has(lower, "shaved|cropped|buzz cut")) next.hair = "cropped"
  if (has(lower, "woman|girl|sister|mother|grandmother|she|her") && look.hair === "short" && !has(lower, "short hair")) next.hair = "long"
  const hair = near("hair|bob|bun|ponytail|beard")
  if (hair) next.hairColour = hair === "red" ? "#7a3b22" : hair === "yellow" ? "#c69a56" : hair === "brown" ? "#4a3122" : colours[hair]!
  if (has(lower, "blond\\w*")) next.hairColour = "#c69a56"
  if (has(lower, "dark skin|black (man|woman|girl|boy)")) next.skin = "#6d4632"
  if (has(lower, "pale|fair skin")) next.skin = "#e6bfa6"
  const garment = ([["raincoat", "raincoat"], ["coat", "coat"], ["jacket", "coat"], ["jumper|sweater", "jumper"], ["shirt", "shirt"]] as const).find(([words]) => has(lower, words))
  if (garment) {
    wear.top = garment[1]
    const colour = near(garment[0])
    if (colour) wear.topColour = colours[colour]!
  }
  for (const [words, extra] of [["glasses", "glasses"], ["scarf", "scarf"], ["cap|hat", "cap"]] as const) if (has(lower, words)) extras.add(extra)
  if (has(lower, "broken glasses|glasses (are )?broken")) {
    extras.delete("glasses")
    extras.add("broken glasses")
  }
  const scarf = near("scarf")
  if (scarf) wear.scarfColour = colours[scarf]!
  return { ...next, wear: { ...wear, extras: [...extras] } }
}

export function shape(before: Made | null, text: string, show: Show): { made: Made; says: string } {
  const lower = text.toLowerCase()
  const now = before ?? fresh
  const colour = colourIn(lower)
  const kind: Made["kind"] = before?.kind ?? (has(lower, "man|woman|girl|boy|sister|brother|mother|father|grandad|grandmother|captain|diver|teacher|he|she|who|person|friend|years old|character") ? "Character" : has(lower, "sound|noise|song|horn|music|hum") ? "Sound" : has(lower, "room|kitchen|pier|harbour|house|street|place|deck|office") ? "Place" : "Prop")
  const called = /\b(?:called|named)\s+([\p{Lu}][\p{L}’']*(?:\s[\p{Lu}][\p{L}’']*)?)/u.exec(text)?.[1]
  if (kind === "Character") {
    const look = shapeLook(now.look, text)
    const name = called ?? (now.name || "New character")
    return { made: { ...now, kind, name, what: now.what || text, look }, says: before ? "Changed. Keep going, or add them." : `Here is a first try${called ? ` at ${called}` : ""}. Tell me what is wrong with it.` }
  }
  if (kind === "Sound") {
    const sound = has(lower, "horn") ? "foghorn" : has(lower, "bell") ? "bell" : has(lower, "sea|waves?|water") ? "waves" : has(lower, "engine|motor") ? "engine" : has(lower, "piano") ? "piano" : has(lower, "strings|music|song") ? "strings" : "drone"
    return { made: { ...now, kind, name: called ?? (now.name || sound[0]!.toUpperCase() + sound.slice(1)), what: now.what || text, sound }, says: "Press play on the left. Say what should be different." }
  }
  const draws: Asset["draws"] = has(lower, "kettle|pot|jug") ? "kettle" : has(lower, "boat|ship") ? "boat hull" : has(lower, "lighthouse|tower") ? "lighthouse" : has(lower, "radio|office") ? "radio room" : has(lower, "pier|dock|harbour") ? "pier" : has(lower, "kitchen|room|house") ? "kitchen" : now.draws
  const key = { kettle: "kettle.colour", "boat hull": "boat.hull", lighthouse: "lighthouse.light", "radio room": "radio.walls", pier: "lamp.light", kitchen: "kitchen.walls" }[draws as string]
  const parts = { ...now.parts, ...(key ? { [key]: colour ? colours[colour]! : (now.parts[key] ?? show.parts[key]!) } : {}) }
  const name = called ?? (now.name || (draws ? { kettle: "Kettle", "boat hull": "Boat", lighthouse: "Lighthouse", "radio room": "Radio room", pier: "Pier", kitchen: "Kitchen" }[draws as string]! : "New prop"))
  return { made: { ...now, kind, name, what: now.what || text, draws, parts }, says: draws ? (before ? "Changed. Keep going, or add it." : "Here is a first try. Tell me what is wrong with it.") : "I can’t draw that in this sample yet. A kettle, a boat, a lighthouse, a kitchen, a pier or a radio room will work." }
}

export const asCharacter = (made: Made, id: string): Character => ({ id, name: made.name, role: "Side", what: made.what, wants: "Not decided yet.", past: "Not written yet.", grows: "Not decided yet.", storyline: "No scenes yet", storylineFix: null, traits: [], beats: [], outfits: [{ id: `${id}-1`, name: "First look", from: "e1", wear: {} }] })

const partNames: Record<string, string> = { "kettle.colour": "Enamel", "boat.hull": "Hull", "lighthouse.light": "Light", "radio.walls": "Walls", "lamp.light": "Lamp light", "kitchen.walls": "Walls" }
export const asAsset = (made: Made, id: string): Asset => ({ id, name: made.name, kind: made.kind as AssetKind, what: made.what, sets: [], draws: made.draws, parts: Object.entries(made.parts).map(([key, value]) => ({ key, name: partNames[key] ?? key, value })), versions: [], sound: made.sound })

export function newProject(text: string): Show {
  const name = text.replace(/^(a|an|the)\s+(series|show)\s+(about|where|of)\s+/i, "").split(/\s+/).slice(0, 4).join(" ").replace(/[.,!?]$/, "").replace(/^./, (letter) => letter.toUpperCase())
  const season: Season = { id: "s1", name: "Season 1", theme: text, story: text, episodes: [{ id: "e1", title: "Episode 1", theme: "", goal: text, happens: [], tension: [], scenes: [], music: [] }] }
  return { revision: 0, name, look: {}, parts: { "kitchen.walls": "#5f7370", "kettle.colour": "#a83a2c", "lamp.shade": "#20342f", "lamp.light": "#ffc27a", "boat.hull": "#2d5560", "lighthouse.light": "#d9f0c2", "radio.walls": "#4a3f38", "radio.case": "#4c5a54" }, seasons: [season], characters: [], assets: [], inbox: [], did: [] }
}

export const nameOf = (show: Show, id: string) => characterOf(show, id)?.name ?? id
