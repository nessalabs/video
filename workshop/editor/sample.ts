import { rates, type Kind, type Strip, type TimelineClip, type TimelineTrack } from "../../src/index.ts"

export const rate = rates["24"]
export const second = 24

export type Look = { x: number; y: number; scale: number; turn: number; opacity: number; light: number; contrast: number; colour: number; warmth: number; volume: number }
export const plain: Look = { x: 0, y: 0, scale: 100, turn: 0, opacity: 100, light: 0, contrast: 0, colour: 0, warmth: 0, volume: 0 }

export type Media = { id: string; name: string; kind: Kind; length: number; video?: string; poster?: string; strip?: Strip; peaks?: readonly number[]; missing?: boolean }
export type EditorClip = TimelineClip & { media: string; look: Look; words?: readonly string[] }
export type SpokenWord = { id: string; text: string; from: number; to: number; filler?: boolean }
export type Suggestion = { id: string; name: string; from: number; to: number }
export type Project = {
  revision: number
  tracks: readonly TimelineTrack[]
  clips: readonly EditorClip[]
  refused: readonly string[]
  caption: string
}

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

const shot = (id: string, name: string): Media => ({
  id,
  name,
  kind: "picture",
  length: 8 * second,
  video: `footage/${id}.mp4`,
  poster: `footage/${id}.jpg`,
  strip: { src: `footage/${id}-strip.jpg`, frames: 8, aspect: 16 / 9, length: 8 * second },
})

const script = "We left the car at the last road sign and walked. | *Um, the sand holds its heat long after the light goes. || By the second morning you stop counting the ridges. | You just, *you *know, follow the edge. || Then the wind drops, and for a minute there is nothing at all."

function speak() {
  const random = seeded(7)
  const words: SpokenWord[] = []
  const phrases: string[][] = [[]]
  const quiet: { from: number; to: number }[] = []
  let at = 10
  for (const token of script.split(" ")) {
    if (token === "|" || token === "||") {
      const pause = token === "||" ? 40 : 14
      if (pause > 20) quiet.push({ from: at + 6, to: at + pause - 6 })
      at += pause
      phrases.push([])
      continue
    }
    const text = token.replace("*", "")
    const length = Math.round(3 + text.length * 0.95 + random() * 2)
    const id = `w${words.length}`
    words.push({ id, text, from: at, to: at + length, filler: token.startsWith("*") })
    phrases.at(-1)!.push(id)
    if (phrases.at(-1)!.length >= 6 && /[,.]$/.test(text) === false && random() > 0.6) phrases.push([])
    at += length + (/[,.]$/.test(text) ? 5 : 1)
  }
  return { words, phrases: phrases.filter((phrase) => phrase.length), quiet, length: at + 10 }
}

export const speech = speak()

const perFrame = 4
const voicePeaks = () => {
  const random = seeded(3)
  const peaks = Array.from({ length: speech.length * perFrame }, () => 0.02 + random() * 0.03)
  for (const word of speech.words) {
    const [from, to] = [word.from * perFrame, word.to * perFrame]
    const loud = 0.5 + random() * 0.45
    for (let i = from; i < to; i += 1) peaks[i] = Math.max(0.06, loud * Math.sin((Math.PI * (i - from + 1)) / (to - from + 1)) ** 0.6 * (0.55 + random() * 0.45))
  }
  return peaks
}

const musicLength = 40 * second
const musicPeaks = () => {
  const random = seeded(11)
  return Array.from({ length: musicLength * perFrame }, (_, i) => {
    const beat = (i / perFrame / second) * 1.6
    const swell = 0.35 + 0.3 * Math.sin((i / (musicLength * perFrame)) * Math.PI)
    return Math.min(1, swell + 0.45 * Math.exp(-(beat % 1) * 5) * (Math.floor(beat) % 4 === 0 ? 1 : 0.6) + random() * 0.1)
  })
}

export const media: readonly Media[] = [
  shot("dunes", "Dunes, first light"),
  shot("ridges", "Ridges in mist"),
  shot("sea", "Open water"),
  shot("night", "Last town"),
  shot("clouds", "Above the cloud"),
  { id: "narration", name: "Narration", kind: "voice", length: speech.length, peaks: voicePeaks() },
  { id: "score", name: "Slow walk", kind: "music", length: musicLength, peaks: musicPeaks() },
  { id: "drone", name: "Drone pass", kind: "picture", length: 6 * second, missing: true },
]

export const byId = (id: string, from: readonly Media[] = media) => from.find((item) => item.id === id)

let made = 0
export const newId = () => `clip-${(made += 1)}`

export function place(item: Media, track: string, start: number, length = item.length, sourceStart = 0): EditorClip {
  return { id: newId(), media: item.id, name: item.name, track, start, length, sourceStart, sourceLength: item.length, strip: item.strip, peaks: item.peaks, look: plain }
}

const words = (name: string, track: string, start: number, length: number, ids?: readonly string[]): EditorClip => ({ id: newId(), media: "", name, track, start, length, sourceStart: 0, sourceLength: null, look: plain, words: ids })

const voiceStart = 26

const captions = speech.phrases.map((phrase) => {
  const said = phrase.map((id) => speech.words.find((word) => word.id === id)!)
  const from = said[0]!.from + voiceStart
  return words(said.map(({ text }) => text).join(" "), "captions", from, said.at(-1)!.to + voiceStart - from, phrase)
})

const total = voiceStart + speech.length

export const project: Project = {
  revision: 0,
  tracks: [
    { id: "titles", kind: "words", name: "Titles" },
    { id: "captions", kind: "words", name: "Captions" },
    { id: "picture", kind: "picture", name: "Picture" },
    { id: "voice", kind: "voice", name: "Narration" },
    { id: "music", kind: "music", name: "Music" },
  ],
  clips: [
    words("Two days in the dunes", "titles", 4, 66),
    ...captions,
    place(media[3]!, "picture", 0, 92, 40),
    place(media[0]!, "picture", 92, 168, 12),
    place(media[1]!, "picture", 260, 132, 20),
    place(media[2]!, "picture", 392, 104, 40),
    place(media[4]!, "picture", 496, Math.min(192, total + 20 - 496)),
    place(media[5]!, "voice", voiceStart),
    place(media[6]!, "music", 0, total + 20),
  ],
  refused: [],
  caption: "plain",
}

const seconds = (frames: number) => `${(frames / second).toFixed(1)} s`

export const suggestions: readonly Suggestion[] = [
  ...speech.quiet.map(({ from, to }, i) => ({ id: `quiet-${i}`, name: `Cut ${seconds(to - from)} of silence`, from, to })),
  { id: "um", name: "Cut “Um”", from: speech.words.find(({ text }) => text === "Um,")!.from, to: speech.words.find(({ text }) => text === "Um,")!.to },
  { id: "you-know", name: "Cut “you know”", from: speech.words.find(({ filler, text }) => filler && text === "you")!.from, to: speech.words.find(({ text }) => text === "know,")!.to },
].sort((a, b) => a.from - b.from)

export const joins = [{ track: "picture", at: 260, name: "Dissolve" }]
