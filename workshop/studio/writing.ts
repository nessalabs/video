import { drafted } from "../../src/studio/model/shot-life.ts"
import type { ScriptScene } from "../../src/studio/model/script.ts"
import type { Camera, Look, Standing } from "../stage/types.ts"
import { asCharacter, draftScenes, plain } from "./drafting.ts"
import { characterOf, editEpisode, editScene, editShot, firstName, inScene, newId, repicture, second, type Episode, type Scene, type Season, type Shot, type Show } from "./show.ts"
import { talking } from "./sound.ts"

export const newSceneName = "New scene"
const still = (camera: Partial<Camera>): Camera => ({ angle: 16, tilt: 5, distance: 4.8, zoom: 34, on: null, move: "still", ...camera })
const close = (who: string, turned: boolean) => still({ angle: turned ? 20 : -20, tilt: 1, distance: 1.7, zoom: 52, on: who })
const lengthFor = (text: string) => Math.max(2 * second, talking(text) + second)

const withPerson = (people: readonly Standing[], who: string): readonly Standing[] => {
  if (people.some((one) => one.who === who)) return people
  const taken = people.map(({ x }) => x)
  const x = [0.55, -0.55, 1.5, -1.5, 0].find((spot) => taken.every((other) => Math.abs(other - spot) > 0.7)) ?? 2.2
  return [...people, { who, x, z: 0.4, turn: x > 0 ? -40 : 40, pose: "stand", mood: "calm", facing: people[0]?.who ?? null }]
}

export const blankShot = (like: Shot | undefined): Shot => ({
  id: newId("shot"),
  what: "",
  length: 3 * second,
  picture: like ? { ...like.picture, camera: still({ on: null }) } : { set: "studio", hour: "day", people: [], camera: still({}), grade: { warmth: 0, contrast: 0, style: "film" } },
  line: null,
  life: drafted,
  cut: { kind: "cut", length: 0 },
})

const closeName = (show: Show, who: string) => `${firstName(characterOf(show, who)!)}, close`
export const namedForLine = (show: Show, shot: Shot) => !shot.what || (!!shot.line && shot.what === closeName(show, shot.line.who))

export function say(show: Show, shot: string, who: string, text?: string): Show {
  if (!characterOf(show, who)) return show
  return editShot(show, shot, (now) => {
    const own = namedForLine(show, now)
    const words = text ?? now.line?.text ?? ""
    const at = now.picture.people.findIndex((one) => one.who === who)
    const people = withPerson(now.picture.people, who)
    const spoken = repicture(now, (picture) => ({ ...picture, people, camera: own ? close(who, (at < 0 ? people.length - 1 : at) % 2 === 1) : picture.camera }))
    return { ...spoken, what: own ? closeName(show, who) : now.what, length: own ? lengthFor(words) : now.length, line: { who, text: words, at: now.line?.at ?? 10 } }
  })
}

export const hush = (show: Show, shot: string) => editShot(show, shot, (now) => ({ ...repicture(now, (picture) => picture), line: null, what: namedForLine(show, now) ? "" : now.what }))

export const addShot = (show: Show, scene: string, after: string | null, shot: Shot) => editScene(show, scene, (now) => {
  const at = after ? now.shots.findIndex(({ id }) => id === after) + 1 : now.shots.length
  return { ...now, shots: [...now.shots.slice(0, at), shot, ...now.shots.slice(at)] }
})
export const removeShot = (show: Show, scene: string, shot: string) => editScene(show, scene, (now) => (now.shots.length < 2 ? { ...now, shots: now.shots.map((one) => (one.id === shot ? { ...blankShot(one), id: one.id } : one)) } : { ...now, shots: now.shots.filter(({ id }) => id !== shot) }))

const tensionOf = (episode: Episode) => episode.scenes.map((_, i) => episode.tension[i] ?? 0.5)
export const putScenes = (show: Show, episode: string, after: string | null, scenes: readonly Scene[]) => editEpisode(show, episode, (now) => {
  const at = after ? now.scenes.findIndex(({ id }) => id === after) + 1 : now.scenes.length
  const tension = tensionOf(now)
  return { ...now, scenes: [...now.scenes.slice(0, at), ...scenes, ...now.scenes.slice(at)], tension: [...tension.slice(0, at), ...scenes.map(() => 0.5), ...tension.slice(at)] }
})
export const removeScene = (show: Show, episode: string, scene: string) => editEpisode(show, episode, (now) => ({ ...now, scenes: now.scenes.filter(({ id }) => id !== scene), tension: tensionOf(now).filter((_, i) => now.scenes[i]!.id !== scene) }))

export function blankScene(episode: Episode, after: string | null): Scene {
  const before = after ? episode.scenes.find(({ id }) => id === after) : episode.scenes[episode.scenes.length - 1]
  const like = before?.shots[before.shots.length - 1]
  const shot = blankShot(like)
  return { id: newId("scene"), name: newSceneName, what: "", budget: 12 * second, notes: [], effects: [], shots: [{ ...shot, picture: { ...shot.picture, people: [] } }] }
}

export const blankEpisode = (number: number): Episode => ({ id: newId("episode"), title: `Episode ${number}`, theme: "", goal: "", happens: [], tension: [], scenes: [], music: [] })
export const blankSeason = (number: number): Season => ({ id: newId("season"), name: `Season ${number}`, theme: "", story: "", episodes: [blankEpisode(1)] })

export function nextSpeaker(show: Show, scene: Scene, before: string | null): string | null {
  const at = before ? scene.shots.findIndex(({ id }) => id === before) : scene.shots.length - 1
  const said = scene.shots.slice(0, at + 1).flatMap(({ line }) => (line ? [line.who] : []))
  const last = said[said.length - 1]
  const others = [...new Set([...said.reverse(), ...inScene(scene)])]
  return others.find((who) => who !== last) ?? last ?? show.characters[0]?.id ?? null
}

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

export function meet(show: Show, name: string): { show: Show; id: string } {
  const found = known(show, name)
  if (found) return { show, id: found }
  const id = newId("character")
  const called = name.replace(/^@/, "").trim()
  const look = lookFor(called)
  return { id, show: { ...show, look: { ...show.look, [id]: look }, characters: [...show.characters, asCharacter({ kind: "Character", name: called, what: "", look, draws: null, parts: {} }, id)] } }
}

export const strangers = (show: Show, scenes: readonly ScriptScene[]) => {
  const names = scenes.flatMap(({ shots }) => shots.flatMap(({ line }) => (line && !known(show, line.who) ? [line.who] : [])))
  return names.filter((name, i) => names.findIndex((other) => other.split(" ")[0]!.toLowerCase() === name.split(" ")[0]!.toLowerCase()) === i)
}

export function fromScript(show: Show, episode: string, scenes: readonly ScriptScene[]): { show: Show; first: string | null } {
  let now = show
  const made: Scene[] = []
  for (const one of scenes) {
    const speakers: string[] = []
    for (const { line } of one.shots) {
      if (!line) continue
      const met = meet(now, line.who)
      now = met.show
      if (!speakers.includes(met.id)) speakers.push(met.id)
    }
    const words = [one.name, one.what, ...one.shots.map(({ what }) => what)].join(" ").replace(/[.!?]+/g, " ")
    const [drafted] = draftScenes(now, `${words} `)
    const named = now.characters.filter((all) => new RegExp(`(^|[^\\p{L}])${firstName(all).toLowerCase()}([^\\p{L}]|$)`, "u").test(words.toLowerCase())).map(({ id }) => id)
    const cast = [...new Set([...speakers, ...named])].slice(0, 5)
    const wide = drafted!.shots[0]!
    const people = cast.reduce(withPerson, [] as readonly Standing[])
    const shots = one.shots.map(({ what, line }, i): Shot => {
      const who = line && known(now, line.who)!
      const inView = who ?? cast.find((id) => what.toLowerCase().includes(firstName(characterOf(now, id)!).toLowerCase()))
      const camera = i && inView ? close(inView, cast.indexOf(inView) % 2 === 1) : wide.picture.camera
      return { ...wide, id: newId("shot"), what, length: line ? lengthFor(line.text) : 3 * second, picture: { ...wide.picture, people, camera }, line: who && line ? { who, text: line.text, at: 10 } : null }
    })
    made.push({ ...drafted!, name: one.name, what: one.what, budget: Math.max(12 * second, shots.reduce((sum, { length }) => sum + length, 0)), shots: shots.length ? shots : drafted!.shots.map((shot) => ({ ...shot, picture: { ...shot.picture, people: cast.length ? people : [] , camera: { ...shot.picture.camera, on: cast.length ? shot.picture.camera.on : null } } })).slice(0, cast.length ? 2 : 1) })
  }
  return { show: putScenes(now, episode, null, made), first: made[0]?.id ?? null }
}

export const counts = (scenes: readonly ScriptScene[]) => ({ scenes: scenes.length, shots: scenes.reduce((sum, { shots }) => sum + shots.length, 0), lines: scenes.reduce((sum, { shots }) => sum + shots.filter(({ line }) => line).length, 0) })

export const typeLine = (show: Show, shot: string, text: string) => editShot(show, shot, (now) => (now.line ? { ...repicture(now, (picture) => picture), length: namedForLine(show, now) ? Math.max(now.length, lengthFor(text)) : now.length, line: { ...now.line, text } } : now))

export function cueIn(text: string, show: Show): { who: string | null; name: string; words: string } | null {
  const [, name, words] = /^@?(\p{L}[\p{L}'’.-]*(?: \p{L}[\p{L}'’.-]*){0,2}):\s+([\s\S]*)$/u.exec(text) ?? []
  return name === undefined ? null : { who: known(show, name) ?? null, name, words: words! }
}
