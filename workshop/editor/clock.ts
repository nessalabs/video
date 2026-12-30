import { useEffect, useRef, useState } from "react"

export function usePlayback(length: number, perSecond: number, start = 0) {
  const [frame, setFrame] = useState(start)
  const [playing, setPlaying] = useState(false)
  const [looping, setLooping] = useState(true)
  const at = useRef(frame)
  at.current = frame
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    if (at.current >= length) at.current = 0
    let exact = at.current
    let next = requestAnimationFrame(function tick(now) {
      if (Math.abs(at.current - exact) > 1.5) exact = at.current
      exact += ((now - last) / 1000) * perSecond
      last = now
      if (exact >= length) {
        if (!looping) {
          setFrame(length)
          setPlaying(false)
          return
        }
        exact = 0
      }
      setFrame(Math.floor(exact))
      next = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(next)
  }, [playing, looping, length, perSecond])
  const seek = (to: number) => setFrame(Math.round(Math.min(length, Math.max(0, to))))
  return { frame: Math.min(frame, length), playing, looping, setPlaying, setLooping, seek }
}
