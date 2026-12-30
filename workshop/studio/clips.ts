import type { Join, Strip, TimelineClip, TimelineTrack } from "../../src/index.ts"
import { step as live } from "../../src/studio/model/shot-life.ts"
import { packedOrder, type ClipSpan, type Shape } from "../../src/timeline/model/clips.ts"
import { editEpisode, editScene, editShot, newId, type Cue, type Episode, type Placed, type Scene, type Shot, type Show } from "./show.ts"
import { speechPeaks, talking, type Heard } from "./sound.ts"

const row = (id: string, name: string): TimelineTrack => ({ id, kind: "music", name, height: 32 })
const base: readonly TimelineTrack[] = [
  { id: "picture", kind: "picture", name: "Picture", packed: true, height: 60 },
  { id: "voice", kind: "voice", name: "Voice", height: 32 },
]

const making = (shot: Shot) => shot.life.job !== null

export function clipsOf(all: readonly Placed[], episode: Episode, offset: number, strips: (id: string) => Strip | undefined, peaks: (sound: Cue["sound"], version: number, length: number) => readonly number[], speakers: (id: string) => string) {
  const total = all.reduce((sum, { shot }) => sum + shot.length, 0)
  const clips: TimelineClip[] = []
  const heard: Heard[] = []
  const scenes = [...new Set(all.map(({ scene }) => scene))]
  for (const { shot, start, label } of all) {
    clips.push({ id: shot.id, track: "picture", start, length: shot.length, sourceStart: 0, sourceLength: null, name: "", said: `${label}, ${shot.what}${making(shot) ? ", making" : ""}`, strip: strips(shot.id) && { ...strips(shot.id)!, length: shot.length } })
    if (shot.line) {
      const length = Math.min(talking(shot.line.text), Math.max(6, shot.length - shot.line.at))
      clips.push({ id: `line:${shot.id}`, track: "voice", start: start + shot.line.at, length, sourceStart: 0, sourceLength: length, name: speakers(shot.line.who), said: `${speakers(shot.line.who)}: ${shot.line.text}`, peaks: speechPeaks(shot.line.text) })
    }
  }
  const put = (cue: Cue, start: number, track: string) => {
    const from = Math.max(0, start)
    const length = Math.min(start + cue.length, total) - from
    if (length < 2) return
    clips.push({ id: cue.id, track, start: from, length, sourceStart: 0, sourceLength: null, name: cue.name, peaks: undefined })
    const last = clips.length - 1
    clips[last] = { ...clips[last]!, peaks: peaks(cue.sound, cue.version, cue.length), sourceLength: cue.length, sourceStart: from - start, gain: 10 ** (cue.volume / 20) * 2.4 }
    heard.push({ id: cue.id, sound: cue.sound, version: cue.version, start: from, length, volume: cue.volume, fade: cue.fade })
  }
  const lay = (cues: readonly { cue: Cue; start: number }[], id: string, name: string) => {
    const lanes: { from: number; to: number }[][] = [[]]
    for (const { cue, start } of cues) {
      const free = lanes.findIndex((taken) => taken.every(({ from, to }) => to <= start || start + cue.length <= from))
      const lane = free < 0 ? lanes.length : free
      ;(lanes[lane] ??= []).push({ from: start, to: start + cue.length })
      put(cue, start, lane ? `${id}-${lane + 1}` : id)
    }
    return lanes.map((_, lane) => row(lane ? `${id}-${lane + 1}` : id, lane ? `${name} ${lane + 1}` : name)).filter((track, lane) => !lane || clips.some((clip) => clip.track === track.id))
  }
  const effects = lay(scenes.flatMap((scene) => scene.effects.map((cue) => ({ cue, start: all.find((one) => one.scene === scene)!.sceneStart + cue.at }))), "effects", "Effects")
  const music = lay(episode.music.map((cue) => ({ cue, start: cue.at - offset })), "music", "Music")
  const tracks = [...base, ...effects, ...(clips.some(({ track }) => track === "music") ? music : [])]
  const seen = new Set<string>()
  return { clips: clips.filter((clip) => {
    const after = clips.some((other) => other !== clip && other.track === clip.track && other.track !== "picture" && seen.has(other.id) && other.start < clip.start + clip.length && clip.start < other.start + other.length)
    if (!after) seen.add(clip.id)
    return !after
  }), tracks, heard, total }
}

export const joinsOf = (all: readonly Placed[], chosen: string | null): Join[] =>
  all.slice(1).map(({ shot, start, label }) => ({ track: "picture", at: start, name: shot.cut.kind === "cut" ? `Cut to ${label}` : `${shot.cut.kind[0]!.toUpperCase()}${shot.cut.kind.slice(1)} to ${label}`, quiet: shot.cut.kind === "cut", on: chosen === shot.id }))

const redo = (shot: Shot, edit: Partial<Shot>): Shot => ({ ...shot, ...edit, life: live(shot.life, { type: "changed" }) })

export function recut(cue: Cue, drawn: ClipSpan, clip: ClipSpan): Cue {
  const by = clip.start - drawn.start
  if (clip.length === drawn.length) return { ...cue, at: Math.max(0, cue.at + by) }
  if (by) return { ...cue, at: cue.at + drawn.sourceStart + by, length: cue.length - drawn.sourceStart - by }
  return clip.length < drawn.length ? { ...cue, length: drawn.sourceStart + clip.length } : cue
}

export function movedClip(show: Show, episode: Episode, all: readonly Placed[], shape: Shape, clip: ClipSpan): Show {
  const shot = all.find((one) => one.shot.id === clip.id)
  if (shot) {
    if (clip.length !== shot.shot.length) return editShot(show, clip.id, (one) => redo(one, { length: Math.max(6, clip.length) }))
    return reordered(show, episode, clip.id, packedOrder(shape, clip))
  }
  if (clip.id.startsWith("line:")) {
    const id = clip.id.slice(5)
    const one = all.find((candidate) => candidate.shot.id === id)
    if (!one?.shot.line) return show
    const at = Math.min(one.shot.length - 6, Math.max(0, clip.start - one.start))
    return editShot(show, id, (now) => redo(now, { line: now.line && { ...now.line, at } }))
  }
  const drawn = shape.clips.find(({ id }) => id === clip.id)
  if (!drawn) return show
  const home = all.find(({ scene }) => scene.effects.some(({ id }) => id === clip.id))
  const set = (cue: Cue): Cue => (cue.id === clip.id ? recut(cue, drawn, clip) : cue)
  if (home) return editScene(show, home.scene.id, (scene) => ({ ...scene, effects: scene.effects.map(set) }))
  return editEpisode(show, episode.id, (now) => ({ ...now, music: now.music.map(set) }))
}

export function reordered(show: Show, episode: Episode, id: string, order: readonly string[]): Show {
  const shots = new Map(episode.scenes.flatMap((scene) => scene.shots.map((shot) => [shot.id, { shot, scene: scene.id }] as const)))
  const at = order.indexOf(id)
  const beside = shots.get(order[at - 1] ?? order[at + 1] ?? id)
  if (!beside) return show
  const home = (one: string) => (one === id ? beside.scene : shots.get(one)!.scene)
  return editEpisode(show, episode.id, (now) => ({ ...now, scenes: now.scenes.map((scene) => (scene.shots.some((shot) => order.includes(shot.id)) || scene.id === beside.scene ? { ...scene, shots: order.filter((one) => home(one) === scene.id).map((one) => shots.get(one)!.shot) } : scene)).filter((scene) => scene.shots.length > 0) }))
}

export function shift(show: Show, episode: Episode, id: string, by: 1 | -1): Show {
  const order = episode.scenes.flatMap(({ shots }) => shots.map((one) => one.id))
  const at = order.indexOf(id)
  if (at < 0 || at + by < 0 || at + by >= order.length) return show
  ;[order[at], order[at + by]] = [order[at + by]!, order[at]!]
  return reordered(show, episode, id, order)
}

export const without = (show: Show, episode: Episode, id: string): Show => id.startsWith("line:") ? setShot(show, id.slice(5), () => ({ line: null })) : editEpisode(show, episode.id, (now) => ({ ...now, scenes: now.scenes.map((scene) => ({ ...scene, shots: scene.shots.filter((one) => one.id !== id), effects: scene.effects.filter((one) => one.id !== id) })).filter(({ shots }) => shots.length > 0), music: now.music.filter((one) => one.id !== id) }))

export function splitShot(show: Show, scene: Scene, id: string, at: number): Show {
  return editScene(show, scene.id, (now) => ({
    ...now,
    shots: now.shots.flatMap((shot) => {
      if (shot.id !== id || at < 6 || at > shot.length - 6) return [shot]
      const rest: Shot = { ...shot, id: newId("shot"), length: shot.length - at, line: null, cut: { kind: "cut", length: 0 }, life: { revision: 0, okay: null, job: null, video: null, failure: null } }
      return [redo(shot, { length: at }), rest]
    }),
  }))
}

export const copyShot = (show: Show, scene: Scene, id: string): Show => editScene(show, scene.id, (now) => ({ ...now, shots: now.shots.flatMap((shot) => (shot.id === id ? [shot, { ...shot, id: newId("shot"), life: { revision: 0, okay: null, job: null, video: null, failure: null } }] : [shot])) }))
export const setShot = (show: Show, id: string, edit: (shot: Shot) => Partial<Shot>) => editShot(show, id, (shot) => redo(shot, edit(shot)))
