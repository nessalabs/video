import { useEffect, useRef, type CSSProperties } from "react"
import type { Look, Media } from "./sample.ts"

export const lookStyle = (look: Look): CSSProperties => ({
  transform: `translate(${look.x}%, ${look.y}%) scale(${look.scale / 100}) rotate(${look.turn}deg)`,
  filter: `brightness(${1 + look.light / 125}) contrast(${1 + look.contrast / 125}) saturate(${1 + look.colour / 100}) ${look.warmth > 0 ? `sepia(${look.warmth / 220})` : `hue-rotate(${-look.warmth / 9}deg)`}`,
})

export function Footage({ item, time, playing, look, opacity = 1 }: { item: Media; time: number; playing: boolean; look: Look; opacity?: number }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const element = video.current
    if (!element) return
    const drift = Math.abs(element.currentTime - time)
    if (playing) {
      if (drift > 0.2) element.currentTime = time
      if (element.paused) element.play().catch(() => {})
    } else {
      if (!element.paused) element.pause()
      if (drift > 0.01) element.currentTime = time
    }
  }, [time, playing])
  return (
    <div className="ed-footage" style={{ ...lookStyle(look), opacity: opacity * (look.opacity / 100), backgroundImage: `url("${item.poster}")` }}>
      {item.video && <video ref={video} src={item.video} poster={item.poster} muted playsInline preload="auto" />}
    </div>
  )
}
