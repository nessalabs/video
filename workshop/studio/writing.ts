import { drafted } from "../../src/studio/model/shot-life.ts"
import { fromText, toText, type Block } from "../../src/studio/model/page.ts"
import { asksOn, blocksOf, saidOn, scenesOf, storyBlocks, storyOf, withAsks, type PageScene, type PageShot } from "../../src/studio/model/script-page.ts"
import type { Camera, Look, Standing } from "../stage/types.ts"
import { asCharacter, draftScenes, plain } from "./drafting.ts"
import { characterOf, editEpisode, editScene, editShot, firstName, inScene, newId, repicture, second, type Episode, type Scene, type Season, type Shot, type Show } from "./show.ts"
import { talking } from "./sound.ts"

const newSceneName = "New scene"
const still = (camera: Partial<Camera>): Camera => ({ angle: 16, tilt: 5, distance: 4.8, zoom: 34, on: null, move: "still", ...camera })
const close = (who: string, turned: boolean) => still({ angle: turned ? 20 : -20, tilt: 1, distance: 1.7, zoom: 52, on: who })
const lengthFor = (text: string) => Math.max(2 * second, talking(text) + second)

const withPerson = (people: readonly Standing[], who: string): readonly Standing[] => {
  if (people.some((one) => one.who === who)) return people
  const taken = people.map(({ x }) => x)
  const x = [0.55, -0.55, 1.5, -1.5, 0].find((spot) => taken.every((other) => Math.abs(other - spot) > 0.7)) ?? 2.2
  return [...people, { who, x, z: 0.4, turn: x > 0 ? -40 : 40, pose: "stand", mood: "calm", facing: people[0]?.who ?? null }]
}

const blankShot = (like: Shot | undefined): Shot => ({
  id: newId("shot"),
  what: "",
  length: 3 * second,
  picture: like ? { ...like.picture, camera: still({ on: null }) } : { set: "studio", hour: "day", people: [], camera: still({}), grade: { warmth: 0, contrast: 0, style: "film" } },
  line: null,
  life: drafted,
  cut: { kind: "cut", length: 0 },
})

const closeName = (show: Show, who: string) => `${firstName(characterOf(show, who)!)}, close`
const namedForLine = (show: Show, shot: Shot) => !shot.what || (!!shot.line && shot.what === closeName(show, shot.line.who))

function speaking(show: Show, now: Shot, who: string, text: string, own: boolean): Shot {
  const at = now.picture.people.findIndex((one) => one.who === who)
  const people = withPerson(now.picture.people, who)
  const spoken = repicture(now, (picture) => ({ ...picture, people, camera: own ? close(who, (at < 0 ? people.length - 1 : at) % 2 === 1) : picture.camera }))
  return { ...spoken, length: own ? lengthFor(text) : Math.max(now.length, lengthFor(text)), line: { who, text, at: now.line?.at ?? 10 } }
}

const tensionOf = (episode: Episode) => episode.scenes.map((_, i) => episode.tension[i] ?? 0.5)
export const putScenes = (show: Show, episode: string, after: string | null, scenes: readonly Scene[]) => editEpisode(show, episode, (now) => {
  const at = after ? now.scenes.findIndex(({ id }) => id === after) + 1 : now.scenes.length
  const tension = tensionOf(now)
  return { ...now, scenes: [...now.scenes.slice(0, at), ...scenes, ...now.scenes.slice(at)], tension: [...tension.slice(0, at), ...scenes.map(() => 0.5), ...tension.slice(at)] }
})
const removeScene = (show: Show, episode: string, scene: string) => editEpisode(show, episode, (now) => ({ ...now, scenes: now.scenes.filter(({ id }) => id !== scene), tension: tensionOf(now).filter((_, i) => now.scenes[i]!.id !== scene) }))

export function blankScene(episode: Episode, after: string | null): Scene {
  const before = after ? episode.scenes.find(({ id }) => id === after) : episode.scenes[episode.scenes.length - 1]
  const like = before?.shots[before.shots.length - 1]
  const shot = blankShot(like)
  return { id: newId("scene"), name: newSceneName, what: "", budget: 12 * second, notes: [], effects: [], shots: [{ ...shot, picture: { ...shot.picture, people: [] } }] }
}

export const blankEpisode = (number: number): Episode => ({ id: newId("episode"), title: `Episode ${number}`, theme: "", goal: "", happens: [], tension: [], scenes: [], music: [] })
export const blankSeason = (number: number): Season => ({ id: newId("season"), name: `Season ${number}`, theme: "", story: "", episodes: [blankEpisode(1)] })

const plainName = (name: string) => name.replace(/^@/, "").trim().toLowerCase()
export const known = (show: Show, name: string) => {
  const said = plainName(name)
  return (show.characters.find((one) => one.name.toLowerCase() === said) ?? show.characters.find((one) => firstName(one).toLowerCase() === said.split(" ")[0] && (!said.includes(" ") || !one.name.includes(" "))))?.id
}

const skins = ["#e2b39a", "#c89478", "#a8734f", "#80563f", "#d1a083"]
const hairs = ["#241a17", "#4a3122", "#7a3b22", "#b9b4aa", "#191412"]
const tops = ["#6e3f3a", "#4f6d45", "#5a4270", "#33566b", "#8a6a2c", "#6c7276"]
const cuts: readonly Look["hair"][] = ["short", "bob", "tied", "cropped", "bun", "long"]
function lookFor(name: string): Look {
  const seed = [...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) >>> 0, 7)
  const pick = <Kind,>(some: readonly Kind[], salt: number) => some[Math.floor(seed / salt) % some.length]!
  return { ...plain, height: 1.6 + (seed % 7) * 0.04, skin: pick(skins, 3), hair: pick(cuts, 11), hairColour: pick(hairs, 5), wear: { ...plain.wear, topColour: pick(tops, 17) } }
}

export function meet(show: Show, name: string, id = newId("character")): { show: Show; id: string } {
  const found = known(show, name)
  if (found) return { show, id: found }
  const called = name.replace(/^@/, "").trim()
  const look = lookFor(called)
  return { id, show: { ...show, look: { ...show.look, [id]: look }, characters: [...show.characters, asCharacter({ kind: "Character", name: called, what: "", look, draws: null, parts: {} }, id)] } }
}


const seenOf = (show: Show, shot: Shot): PageShot => ({ id: shot.id, what: namedForLine(show, shot) && (shot.line || !shot.what) ? "" : shot.what, line: shot.line ? { who: shot.line.who, text: shot.line.text } : null })
const seenScenes = (show: Show, episode: Episode): readonly PageScene[] => episode.scenes.map(({ id, name, what, shots }) => ({ id, name, what, shots: shots.map((shot) => seenOf(show, shot)) }))
const saidIn = (show: Show, episode: Episode) => blocksOf(seenScenes(show, episode))
export const scriptBlocks = (show: Show, episode: Episode) => withAsks(saidIn(show, episode), episode.asks ?? [])

function shotFrom(show: Show, now: Shot, { what, line }: PageShot): Shot {
  const was = seenOf(show, now)
  if (was.what === what && was.line?.who === line?.who && was.line?.text === line?.text) return now
  const own = !what
  let next = now
  if (line && (was.line?.who !== line.who || (own && was.what))) next = speaking(show, now, line.who, line.text, own)
  else if (line && was.line?.text !== line.text) next = { ...repicture(now, (picture) => picture), length: own ? Math.max(now.length, lengthFor(line.text)) : now.length, line: { ...now.line!, text: line.text } }
  else if (!line && now.line) next = { ...repicture(now, (picture) => picture), line: null }
  return { ...next, what: what || (line && characterOf(show, line.who) ? closeName(show, line.who) : "") }
}

export const writeScript = (show: Show, episode: string, blocks: readonly Block[]) => editEpisode(show, episode, (now) => {
  const page = scenesOf(saidOn(blocks), seenScenes(show, now), () => newId("written"))
  const shots = new Map(now.scenes.flatMap((scene) => scene.shots.map((shot) => [shot.id, shot] as const)))
  let like = now.scenes[0]?.shots[0]
  const scenes = page.map((one): Scene => {
    const before = now.scenes.find(({ id }) => id === one.id)
    const empty = { ...blankShot(like), picture: { ...blankShot(like).picture, people: [] } }
    let last = before?.shots[0] ?? empty
    const made = one.shots.map((shot) => (last = shotFrom(show, shots.get(shot.id) ?? { ...blankShot(last), id: shot.id }, shot)))
    const all = made.length ? made : [{ ...blankShot(last), id: before?.shots[0]?.id ?? newId("shot") }]
    like = all[all.length - 1]
    if (before && before.name === one.name && before.what === one.what && before.shots.length === all.length && before.shots.every((shot, i) => shot === all[i])) return before
    return { ...(before ?? { id: one.id, budget: 12 * second, notes: [], effects: [] }), name: one.name, what: one.what, shots: all }
  })
  const after = { ...now, scenes }
  return { ...after, asks: asksOn(blocks, saidIn(show, after)), tension: scenes.map(({ id }) => { const at = now.scenes.findIndex((one) => one.id === id); return at < 0 ? 0.5 : (now.tension[at] ?? 0.5) }) }
})

export const drawn = (show: Show, episode: string, scenes: ReadonlySet<string>) => {
  let changed = false
  const next = editEpisode(show, episode, (now) => ({ ...now, scenes: now.scenes.map((scene) => {
    if (!scenes.has(scene.id)) return scene
    const words = [scene.name, scene.what, ...scene.shots.map(({ what }) => what)].join(" ").replace(/[.!?]+/g, " ")
    const [drafted] = draftScenes(show, `${words || "A room"} `)
    const named = show.characters.filter((all) => new RegExp(`(^|[^\\p{L}])${firstName(all).toLowerCase()}([^\\p{L}]|$)`, "u").test(words.toLowerCase())).map(({ id }) => id)
    const cast = [...new Set([...scene.shots.flatMap(({ line }) => (line ? [line.who] : [])), ...named])].slice(0, 5)
    const wide = drafted!.shots[0]!.picture
    const people = cast.reduce(withPerson, [] as readonly Standing[])
    const shots = scene.shots.map((shot, i): Shot => {
      const inView = shot.line?.who ?? cast.find((id) => shot.what.toLowerCase().includes(firstName(characterOf(show, id)!).toLowerCase()))
      const picture = { ...wide, people, camera: (i || namedForLine(show, shot)) && inView ? close(inView, cast.indexOf(inView) % 2 === 1) : { ...wide.camera, on: null } }
      if (JSON.stringify(picture) === JSON.stringify(shot.picture)) return shot
      changed = true
      return repicture(shot, () => picture)
    })
    return { ...scene, shots }
  }) }))
  return changed ? next : show
}

const partsOf = (season: Season) => ({ lines: season.story ? season.story.split("\n") : [], parts: season.episodes.map(({ id, title, goal, happens }) => ({ id, name: title, what: goal, happens: happens.filter(Boolean) })) })
export const seasonBlocks = (season: Season) => withAsks(storyBlocks(partsOf(season)), season.asks ?? [])

export function writeSeason(season: Season, blocks: readonly Block[]): Season {
  const shelf = season.shelf ?? []
  const all = [...season.episodes, ...shelf]
  const { lines, parts } = storyOf(saidOn(blocks), { lines: [], parts: partsOf({ ...season, episodes: all }).parts }, () => newId("episode"))
  const episodes = parts.map(({ id, name, what, happens }, i): Episode => ({ ...(all.find((one) => one.id === id) ?? blankEpisode(i + 1)), id, title: name, goal: what, happens }))
  const left = all.filter((one) => one.scenes.length > 0 && !episodes.some(({ id }) => id === one.id))
  const after: Season = { ...season, story: lines.join("\n"), episodes: episodes.length ? episodes : [blankEpisode(1)], shelf: left }
  return { ...after, asks: asksOn(blocks, storyBlocks(partsOf(after))) }
}

export function setSceneAside(show: Show, episode: string, scene: string): Show {
  const now = show.seasons.flatMap(({ episodes }) => episodes).find(({ id }) => id === episode)
  const one = now?.scenes.find(({ id }) => id === scene)
  if (!now || !one) return show
  const text = toText(saidIn(show, { ...now, scenes: [one] }), (id) => firstName(characterOf(show, id)!))
  return editEpisode(removeScene(show, episode, scene), episode, (all) => ({ ...all, cuts: text ? [text, ...(all.cuts ?? [])] : all.cuts }))
}

const speakerIn = (show: Show) => (name: string) => known(show, name) ?? null
export type Kept = { season: string; episode: string | null; at: number; text: string }
const withoutCut = <One extends { cuts?: readonly string[] }>(one: One, at: number): One => ({ ...one, cuts: one.cuts?.filter((_, i) => i !== at) })
export const dropKept = (show: Show, { season, episode, at }: Kept): Show => (episode ? editEpisode(show, episode, (now) => withoutCut(now, at)) : { ...show, seasons: show.seasons.map((one) => (one.id === season ? withoutCut(one, at) : one)) })
export function returnKept(show: Show, kept: Kept): Show {
  const without = dropKept(show, kept)
  const season = without.seasons.find(({ id }) => id === kept.season)!
  const episode = season.episodes.find(({ id }) => id === kept.episode)
  if (!episode) return { ...without, seasons: without.seasons.map((one) => (one.id === season.id ? writeSeason(one, [...seasonBlocks(one), ...fromText(kept.text, () => null)]) : one)) }
  const before = new Set(episode.scenes.map(({ id }) => id))
  const after = writeScript(without, episode.id, [...scriptBlocks(without, episode), ...fromText(kept.text, speakerIn(without))])
  const added = after.seasons.flatMap(({ episodes }) => episodes).find(({ id }) => id === episode.id)!.scenes.filter(({ id }) => !before.has(id))
  return added.length ? drawn(after, episode.id, new Set(added.map(({ id }) => id))) : after
}
