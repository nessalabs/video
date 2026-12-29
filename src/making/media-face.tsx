export function MediaFace({ poster, peaks }: { poster?: string; peaks?: readonly number[] }) {
  if (poster) return <img src={poster} alt="" />
  if (!peaks) return null
  const bars = 24
  return (
    <svg viewBox={`0 0 ${bars * 3} 40`} aria-hidden className="cr-mini-wave" data-kind="voice">
      {Array.from({ length: bars }, (_, i) => {
        const tall = Math.max(2, (peaks[Math.floor((i / bars) * peaks.length)] ?? 0) * 34)
        return <rect key={i} x={i * 3} y={(40 - tall) / 2} width={2} height={tall} />
      })}
    </svg>
  )
}
