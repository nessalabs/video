export type Pace = { id: string; name: string; length: number; tension: number; value: string }
export type PacingProps = { scenes: readonly Pace[]; current?: string | null; onPick?: (id: string) => void }

export function Pacing({ scenes, current, onPick }: PacingProps) {
  const total = scenes.reduce((sum, one) => sum + one.length, 0) || 1
  let from = 0
  const points = scenes.map((one) => {
    const x = ((from + one.length / 2) / total) * 100
    from += one.length
    return { x, y: 100 - one.tension * 84 - 8 }
  })
  const line = points.length
    ? `M0,${points[0]!.y + 6} ` + [...points, { x: 100, y: points[points.length - 1]!.y - 4 }].map((point, i, all) => {
        const before = all[i - 1] ?? { x: 0, y: points[0]!.y + 6 }
        const half = (point.x - before.x) / 2
        return `C${before.x + half},${before.y} ${point.x - half},${point.y} ${point.x},${point.y}`
      }).join(" ")
    : ""
  return (
    <div className="cr-pacing" role="group" aria-label="Pacing">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path d={line} /></svg>
      <div className="cr-pacing-scenes">
        {scenes.map((one) => (
          <button key={one.id} type="button" className="small" aria-current={one.id === current || undefined} aria-label={`${one.name}, ${one.value}, tension ${Math.round(one.tension * 100)}%`} style={{ flexGrow: one.length }} onClick={() => onPick?.(one.id)}>
            <span>{one.name}</span>
            <span>{one.value}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
