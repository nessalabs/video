import { useEffect, useMemo, useRef } from "react"
import { second, type SoundName } from "./show.ts"

let context: AudioContext | null = null
let hiss: AudioBuffer | null = null

function audio() {
  context ??= new AudioContext()
  if (context.state === "suspended") void context.resume()
  if (!hiss) {
    hiss = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const samples = hiss.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  return context
}

type Voice = (ctx: AudioContext, out: AudioNode, at: number, length: number, version: number) => (AudioScheduledSourceNode)[]

function noise(ctx: AudioContext, out: AudioNode, at: number, length: number, type: BiquadFilterType, frequency: number, q: number, loud: number) {
  const source = ctx.createBufferSource()
  source.buffer = hiss
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = q
  const gain = ctx.createGain()
  gain.gain.value = loud
  source.connect(filter).connect(gain).connect(out)
  source.start(at)
  source.stop(at + length)
  return { source, filter, gain }
}

function tone(ctx: AudioContext, out: AudioNode, at: number, length: number, type: OscillatorType, frequency: number, loud: number, rise = 0.02, fall = 0.2) {
  const source = ctx.createOscillator()
  source.type = type
  source.frequency.value = frequency
  const gain = ctx.createGain()
  const top = Math.max(at + rise, at + length - fall)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(loud, at + rise)
  gain.gain.setValueAtTime(loud, top)
  gain.gain.linearRampToValueAtTime(0, at + length)
  source.connect(gain).connect(out)
  source.start(at)
  source.stop(at + length)
  return source
}

const keys = [146.83, 130.81, 155.56, 138.59, 123.47]

const voices: Record<SoundName, Voice> = {
  waves: (ctx, out, at, length, version) => {
    const { source, gain, filter } = noise(ctx, out, at, length, "lowpass", 420 + version * 120, 0.4, 0.22)
    const swell = 3.4 + version * 0.5
    for (let t = 0; t < length; t += swell) {
      gain.gain.linearRampToValueAtTime(0.5, at + t + swell * 0.45)
      gain.gain.linearRampToValueAtTime(0.16, at + t + swell)
      filter.frequency.linearRampToValueAtTime(900 + version * 160, at + t + swell * 0.45)
      filter.frequency.linearRampToValueAtTime(380, at + t + swell)
    }
    return [source]
  },
  foghorn: (ctx, out, at, length, version) => {
    const low = [92, 78, 104, 69, 87][version % 5]!
    const first = length * 0.42
    return [low, low * 1.005, low * 2].flatMap((frequency, i) => [
      tone(ctx, out, at, first, i === 2 ? "triangle" : "sawtooth", frequency, i === 2 ? 0.12 : 0.13, 0.25, 0.35),
      tone(ctx, out, at + first + 0.15, Math.max(0.3, length - first - 0.15), i === 2 ? "triangle" : "sawtooth", frequency * 0.79, i === 2 ? 0.1 : 0.12, 0.2, 0.5),
    ])
  },
  kettle: (ctx, out, at, length, version) => {
    const all: AudioScheduledSourceNode[] = [noise(ctx, out, at, length, "bandpass", 2600, 2, 0.03).source]
    for (let t = 0.1; t < length; t += 0.35 + ((t * 7 + version) % 1) * 0.5) all.push(tone(ctx, out, at + t, 0.035, "square", 1900 + version * 210, 0.05, 0.002, 0.03))
    return all
  },
  static: (ctx, out, at, length, version) => {
    const { source, gain } = noise(ctx, out, at, length, "bandpass", 1500 + version * 250, 0.8, 0.1)
    for (let t = 0; t < length; t += 0.18) gain.gain.linearRampToValueAtTime(0.06 + ((t * 13.7 + version) % 1) * 0.12, at + t)
    return [source, tone(ctx, out, at, length, "sine", 60, 0.07)]
  },
  bell: (ctx, out, at, length, version) => [1, 2.76, 5.4].map((over, i) => tone(ctx, out, at, Math.min(length, 1.6), "sine", (520 + version * 70) * over, 0.16 / (i + 1), 0.004, 1.4)),
  engine: (ctx, out, at, length, version) => {
    const low = 38 + version * 4
    const beat = ctx.createOscillator()
    const depth = ctx.createGain()
    const body = ctx.createGain()
    body.gain.value = 0.2
    beat.frequency.value = 7 + version * 0.6
    depth.gain.value = 0.12
    beat.connect(depth).connect(body.gain)
    body.connect(out)
    beat.start(at)
    beat.stop(at + length)
    return [beat, tone(ctx, body, at, length, "sawtooth", low, 0.6, 0.4, 0.6), tone(ctx, body, at, length, "triangle", low * 2.02, 0.7, 0.4, 0.6)]
  },
  creak: (ctx, out, at, length, version) => {
    const all: AudioScheduledSourceNode[] = []
    for (let t = 0; t < length; t += 1.1) {
      const one = tone(ctx, out, at + t, Math.min(0.7, length - t), "sawtooth", 170 + version * 30, 0.035, 0.1, 0.3)
      one.frequency.linearRampToValueAtTime(240 + version * 36, at + t + 0.5)
      all.push(one)
    }
    return all
  },
  strings: (ctx, out, at, length, version) => {
    const root = keys[version % 5]! / 2
    const soft = ctx.createBiquadFilter()
    soft.type = "lowpass"
    soft.frequency.value = 760
    soft.connect(out)
    const chords = [[1, 1.5, 2.4], [0.8, 1.2, 2], [0.9, 1.35, 1.8]]
    const each = 4
    const all: AudioScheduledSourceNode[] = []
    for (let i = 0; i * each < length; i++) for (const part of chords[i % 3]!) for (const off of [0.997, 1.004]) all.push(tone(ctx, soft, at + i * each, Math.min(each + 0.8, length - i * each), "sawtooth", root * part * off, 0.05, 1.2, 1.1))
    return all
  },
  piano: (ctx, out, at, length, version) => {
    const root = keys[version % 5]! * 2
    const notes = [1, 1.2, 1.5, 0.9, 1.8, 1.5, 0.8, 1.2]
    const all: AudioScheduledSourceNode[] = []
    for (let i = 0; i * 1.15 < length - 0.3; i++) for (const [over, loud] of [[1, 0.16], [2, 0.05], [3.01, 0.02]] as const) all.push(tone(ctx, out, at + i * 1.15, Math.min(2.4, length - i * 1.15), "sine", root * notes[(i * (version + 1)) % 8]! * over, loud, 0.005, 2.2))
    return all
  },
  drone: (ctx, out, at, length, version) => [1, 1.498, 2.003].map((over) => tone(ctx, out, at, length, "triangle", (keys[version % 5]! / 2) * over, 0.08, 1.5, 1.5)),
}

export type Playing = { stop: () => void }

export function play(sound: SoundName, version: number, length: number, volume = 0, fade = 0.05): Playing {
  const ctx = audio()
  const gain = ctx.createGain()
  const now = ctx.currentTime + 0.02
  const loud = 10 ** (volume / 20)
  const soft = Math.min(fade, length / 2)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(loud, now + Math.max(0.01, soft))
  gain.gain.setValueAtTime(loud, Math.max(now + soft, now + length - soft))
  gain.gain.linearRampToValueAtTime(0, now + length)
  gain.connect(ctx.destination)
  const sources = voices[sound](ctx, gain, now, length, version)
  return {
    stop: () => {
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
      for (const one of sources) one.stop(ctx.currentTime + 0.12)
    },
  }
}

export type Heard = { id: string; sound: SoundName; version: number; start: number; length: number; volume: number; fade: number }

export function useSounds(cues: readonly Heard[], frame: number, playing: boolean, off: readonly string[] = []) {
  const going = useRef(new Map<string, Playing>())
  const last = useRef(frame)
  useEffect(() => {
    const jumped = frame < last.current || frame > last.current + 12
    last.current = frame
    if (!playing || jumped) {
      for (const one of going.current.values()) one.stop()
      going.current.clear()
    }
    if (!playing) return
    for (const cue of cues) {
      const inside = frame >= cue.start && frame < cue.start + cue.length && !off.includes(cue.id)
      const key = `${cue.id}-${cue.version}-${cue.volume}`
      if (inside && !going.current.has(key)) going.current.set(key, play(cue.sound, cue.version, (cue.start + cue.length - frame) / second, cue.volume, frame === cue.start ? cue.fade : 0.05))
      if (!inside && going.current.has(key)) {
        going.current.get(key)!.stop()
        going.current.delete(key)
      }
    }
  })
  useEffect(() => () => {
    for (const one of going.current.values()) one.stop()
    going.current.clear()
  }, [])
}

const shape: Record<SoundName, (t: number, version: number) => number> = {
  waves: (t, v) => 0.3 + 0.4 * Math.sin(t * (1.8 - v * 0.14)) ** 2,
  foghorn: (t) => (t % 3.2 < 1.3 ? 0.9 : t % 3.2 < 1.5 ? 0.1 : 0.75),
  kettle: (t, v) => ((t * 5 + v) % 1 < 0.2 ? 0.6 : 0.1),
  static: (t, v) => 0.25 + ((t * 13.7 + v) % 1) * 0.4,
  bell: (t) => Math.exp(-t * 2.6),
  engine: (t) => 0.45 + 0.2 * Math.sin(t * 40),
  creak: (t) => (t % 1.1 < 0.7 ? 0.5 * Math.sin(((t % 1.1) / 0.7) * Math.PI) : 0.05),
  strings: (t) => 0.35 + 0.35 * Math.sin(((t % 4) / 4) * Math.PI),
  piano: (t) => 0.8 * Math.exp(-(t % 1.15) * 2.4) + 0.08,
  drone: () => 0.5,
}

export function usePeaks() {
  return useMemo(() => {
    const kept = new Map<string, readonly number[]>()
    return (sound: SoundName, version: number, length: number) => {
      const key = `${sound}-${version}-${length}`
      const found = kept.get(key)
      if (found) return found
      const count = Math.max(8, Math.round((length / second) * 30))
      const peaks = Array.from({ length: count }, (_, i) => Math.min(1, shape[sound](i / 30, version) * (0.78 + ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.22)))
      kept.set(key, peaks)
      return peaks
    }
  }, [])
}

export const talking = (text: string) => Math.round((text.split(/\s+/).length * 0.31 + 0.4) * second)
export const speechPeaks = (text: string) => Array.from({ length: talking(text) }, (_, i) => Math.abs(Math.sin(i * 0.9 + text.length) * Math.sin(i * 0.37)) * 0.8 + 0.08)
