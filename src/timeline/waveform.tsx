import { useMemo } from "react"

export type WaveformProps = { peaks: readonly number[]; height: number; from: number; to: number; peaksPerPixel: number; firstPeak: number; gain?: number }

export function outline({ peaks, height, from, to, peaksPerPixel, firstPeak, gain = 1 }: WaveformProps): string {
  const pitch = 3
  let path = ""
  for (let x = Math.floor(from / pitch) * pitch; x < to; x += pitch) {
    const a = Math.floor(firstPeak + x * peaksPerPixel)
    const b = Math.max(a + 1, Math.floor(firstPeak + (x + pitch) * peaksPerPixel))
    const stride = Math.max(1, Math.floor((b - a) / 32))
    let peak = 0
    for (let i = Math.max(0, a); i < Math.min(b, peaks.length); i += stride) peak = Math.max(peak, peaks[i]!)
    const tall = Math.max(1, Math.min(1, peak * gain) * height)
    path += `M${x + 0.5} ${((height - tall) / 2).toFixed(1)}h2v${tall.toFixed(1)}h-2z`
  }
  return path
}

export function Waveform(props: WaveformProps) {
  const { peaks, height, from, to, peaksPerPixel, firstPeak, gain } = props
  const path = useMemo(() => outline({ peaks, height, from, to, peaksPerPixel, firstPeak, gain }), [peaks, height, from, to, peaksPerPixel, firstPeak, gain])
  return <svg className="cr-waveform" aria-hidden style={{ height }}><path d={path} /></svg>
}
