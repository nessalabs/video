export type Aim = { readonly angle: number; readonly tilt: number; readonly zoom: number }
export type Sample = Aim & { readonly at: number }

export type Recording =
  | { readonly phase: "ready"; readonly budget: number }
  | { readonly phase: "recording"; readonly budget: number; readonly shot: string; readonly samples: readonly Sample[]; readonly length: number }
  | { readonly phase: "recorded"; readonly budget: number; readonly shot: string; readonly samples: readonly Sample[]; readonly length: number }

export type RecordingEvent =
  | { type: "start"; shot: string; aim: Aim }
  | { type: "moved"; at: number; aim: Aim }
  | { type: "end"; at: number }
  | { type: "keep" }
  | { type: "discard" }
  | { type: "left"; shot: string }
  | { type: "budget"; budget: number }

export type Kept = { readonly shot: string; readonly samples: readonly Sample[]; readonly length: number }
export type RecordingStep = { readonly recording: Recording; readonly kept: Kept | null }

export const ready = (budget: number): Recording => ({ phase: "ready", budget })

export const over = (recording: Recording) => (recording.phase === "ready" ? 0 : Math.max(0, recording.length - recording.budget))

const longest = 24 * 60

export function step(now: Recording, event: RecordingEvent): RecordingStep {
  const stay = (recording: Recording): RecordingStep => ({ recording, kept: null })
  switch (event.type) {
    case "start":
      return now.phase === "ready" ? stay({ phase: "recording", budget: now.budget, shot: event.shot, samples: [{ at: 0, ...event.aim }], length: 0 }) : stay(now)
    case "moved": {
      if (now.phase !== "recording" || event.at < now.length || event.at > longest) return stay(now)
      const before = now.samples.filter(({ at }) => at < event.at)
      return stay({ ...now, length: event.at, samples: [...before, { at: event.at, ...event.aim }] })
    }
    case "end": {
      if (now.phase !== "recording") return stay(now)
      const length = Math.min(longest, Math.max(now.length, event.at))
      return length < 1 ? stay(ready(now.budget)) : stay({ ...now, phase: "recorded", length })
    }
    case "keep":
      return now.phase === "recorded" ? { recording: ready(now.budget), kept: { shot: now.shot, samples: now.samples, length: now.length } } : stay(now)
    case "discard":
      return now.phase === "ready" ? stay(now) : stay(ready(now.budget))
    case "left":
      return now.phase !== "ready" && now.shot === event.shot ? stay(ready(now.budget)) : stay(now)
    case "budget":
      return event.budget < 1 ? stay(now) : stay({ ...now, budget: event.budget })
  }
}

export function aimAt(samples: readonly Sample[], at: number): Aim {
  const next = samples.findIndex((sample) => sample.at >= at)
  if (next === 0) return samples[0]!
  if (next < 0) return samples[samples.length - 1]!
  const [a, b] = [samples[next - 1]!, samples[next]!]
  const part = (at - a.at) / (b.at - a.at)
  const mix = (from: number, to: number) => from + (to - from) * part
  return { angle: mix(a.angle, b.angle), tilt: mix(a.tilt, b.tilt), zoom: mix(a.zoom, b.zoom) }
}
