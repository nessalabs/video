export type Strip = { src: string; frames: number; aspect: number; length: number }

export type FilmstripProps = { strip: Strip; height: number; pixelsPerFrame: number; sourceStart: number; from: number; to: number }

export function Filmstrip({ strip, height, pixelsPerFrame, sourceStart, from, to }: FilmstripProps) {
  const width = height * strip.aspect
  const first = Math.floor(Math.max(0, from) / width)
  const count = Math.max(0, Math.ceil(to / width) - first)
  return (
    <div className="cr-filmstrip" aria-hidden style={{ height }}>
      {Array.from({ length: count }, (_, i) => {
        const left = (first + i) * width
        const source = sourceStart + (left + width / 2) / pixelsPerFrame
        const cell = Math.min(strip.frames - 1, Math.max(0, Math.floor((source / strip.length) * strip.frames)))
        return <span key={first + i} style={{ left, width, height, backgroundImage: `url("${strip.src}")`, backgroundSize: `${width * strip.frames}px ${height}px`, backgroundPosition: `${-cell * width}px 0` }} />
      })}
    </div>
  )
}
