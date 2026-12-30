export type Rate = { readonly num: number; readonly den: number }

export const rates = {
  "23.976": { num: 24000, den: 1001 },
  "24": { num: 24, den: 1 },
  "25": { num: 25, den: 1 },
  "29.97": { num: 30000, den: 1001 },
  "30": { num: 30, den: 1 },
  "50": { num: 50, den: 1 },
  "59.94": { num: 60000, den: 1001 },
  "60": { num: 60, den: 1 },
} as const satisfies Record<string, Rate>

const nominal = (rate: Rate) => Math.round(rate.num / rate.den)
const drops = (rate: Rate) => rate.den === 1001 && nominal(rate) % 30 === 0
const two = (n: number) => String(n).padStart(2, "0")

export const toSeconds = (frames: number, rate: Rate) => (frames * rate.den) / rate.num
export const toFrames = (seconds: number, rate: Rate) => Math.round((seconds * rate.num) / rate.den)

function dropped(frames: number, rate: Rate) {
  const skipped = nominal(rate) / 15
  const perMinute = nominal(rate) * 60 - skipped
  const perTen = perMinute * 10 + skipped
  const tens = Math.floor(frames / perTen)
  const rest = frames % perTen
  const minutes = rest < skipped ? 0 : Math.floor((rest - skipped) / perMinute)
  return frames + skipped * (tens * 9 + minutes)
}

export function timecode(frames: number, rate: Rate): string {
  const whole = Math.max(0, Math.round(frames))
  const fps = nominal(rate)
  const counted = drops(rate) ? dropped(whole, rate) : whole
  const seconds = Math.floor(counted / fps)
  const mark = drops(rate) ? ";" : ":"
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}${mark}${two(counted % fps)}`
}

export function readTimecode(text: string, rate: Rate): number | null {
  const parts = text.trim().split(/[:;.]/)
  if (parts.length < 1 || parts.length > 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return null
  const [ff, ss = 0, mm = 0, hh = 0] = parts.map(Number).reverse() as [number, number?, number?, number?]
  const fps = nominal(rate)
  if (ff >= fps || ss > 59 || mm > 59) return null
  const counted = ((hh * 60 + mm) * 60 + ss) * fps + ff
  if (!drops(rate)) return counted
  const skipped = fps / 15
  if (ss === 0 && ff < skipped && mm % 10 !== 0) return null
  const minutes = hh * 60 + mm
  return counted - skipped * (minutes - Math.floor(minutes / 10))
}

export function clock(frames: number, rate: Rate): string {
  const seconds = Math.max(0, Math.floor(toSeconds(frames, rate)))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return hours ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`
}

export type Tick = { readonly frame: number; readonly label: string | null }

const steps = (fps: number) => [1, 2, 5, 10, fps, fps * 2, fps * 5, fps * 10, fps * 30, fps * 60, fps * 300, fps * 600, fps * 1800, fps * 3600]

export function ticks(from: number, to: number, pixelsPerFrame: number, rate: Rate, labelRoom = 84): Tick[] {
  const fps = nominal(rate)
  const all = steps(fps)
  const labelled = all.find((step) => step * pixelsPerFrame >= labelRoom) ?? all[all.length - 1]!
  const minor = all.filter((step) => step < labelled && labelled % step === 0 && step * pixelsPerFrame >= 8)[0] ?? labelled
  const out: Tick[] = []
  for (let frame = Math.max(0, Math.floor(from / minor) * minor); frame <= to; frame += minor) {
    out.push({ frame, label: frame % labelled ? null : labelled < fps ? timecode(frame, rate).slice(3) : clock(frame, rate) })
  }
  return out
}
