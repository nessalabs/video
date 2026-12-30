import assert from "node:assert/strict"
import { test } from "node:test"
import { moved, trimmedEnd, trimmedStart, type ClipSpan, type Shape } from "../../src/timeline/model/clips.ts"
import { clipsOf, movedClip, without } from "./clips.ts"
import { editEpisode, placed, startShow as show, type Cue, type Episode, type Show } from "./show.ts"

const first = show.seasons[0]!.episodes.find(({ scenes }) => scenes.length > 1)!
const cue = (at: number, length: number): Cue => ({ id: "cue", name: "Cue", sound: "strings", version: 1, at, length, volume: 0, fade: 0 })
const episodeOf = (now: Show): Episode => now.seasons.flatMap(({ episodes }) => episodes).find(({ id }) => id === first.id)!
const withMusic = (music: Cue) => editEpisode(show, first.id, (now) => ({ ...now, music: [music] }))

function drawn(now: Show, scene: number | null) {
  const episode = episodeOf(now)
  const whole = placed(episode.scenes)
  const only = scene === null ? null : episode.scenes[scene]!
  const offset = only ? whole.find((one) => one.scene === only)!.start : 0
  const all = only ? placed([only], episode.scenes) : whole
  const { clips, tracks } = clipsOf(all, episode, offset, () => undefined, () => [], (id) => id)
  const shape: Shape = { revision: 0, tracks, clips }
  return { episode, all, offset, shape, clip: clips.find(({ id }) => id === "cue") }
}
const ends = ({ at, length }: Cue) => at + length

test("a sound dragged in one view keeps the parts of it outside that view", () => {
  const scenes = first.scenes.map((_, i) => i)
  const total = placed(first.scenes).reduce((sum, { shot }) => sum + shot.length, 0)
  let cut = 0
  for (const view of [null, ...scenes])
    for (let at = 0; at < total; at += 37)
      for (const length of [24, 150, 400, total + 50]) {
        const before = cue(at, length)
        const now = withMusic(before)
        const { episode, all, offset, shape, clip } = drawn(now, view)
        if (!clip) continue
        if (clip.length < length) cut += 1
        const after = (to: ClipSpan) => episodeOf(movedClip(now, episode, all, shape, to)).music[0]!
        for (const by of [-30, -1, 0, 1, 30]) {
          const slid = moved(shape, clip, clip.start + by, clip.track)
          assert.deepEqual(after(slid), { ...before, at: Math.max(0, at + slid.start - clip.start) })

          const late = trimmedStart(shape, clip, clip.start + by)
          const left = after(late)
          assert.equal(ends(left), ends(before))
          assert.equal(left.at, late.start === clip.start ? at : offset + late.start)

          const early = trimmedEnd(shape, clip, clip.start + clip.length + by)
          const right = after(early)
          assert.equal(right.at, at)
          assert.equal(ends(right), early.length < clip.length ? offset + early.start + early.length : ends(before))
        }
      }
  assert(cut > 20, `${cut} cues reached past their view`)
})

test("deleting a voice clip takes the line and nothing else", () => {
  const spoken = placed(first.scenes).filter(({ shot }) => shot.line)
  assert(spoken.length > 0)
  for (const { shot } of spoken) {
    const left = episodeOf(without(show, first, `line:${shot.id}`))
    assert.deepEqual(left.scenes.flatMap(({ shots }) => shots.map(({ id, line }) => [id, line])), first.scenes.flatMap(({ shots }) => shots.map(({ id, line }) => [id, id === shot.id ? null : line])))
    assert.deepEqual(left.music, first.music)
  }
})
