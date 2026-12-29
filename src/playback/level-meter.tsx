export type LevelMeterProps = { levels: readonly number[]; peaks?: readonly number[]; label?: string }

const floor = -48
const reach = (db: number) => Math.min(100, Math.max(0, ((db - floor) / -floor) * 100))

export function LevelMeter({ levels, peaks = [], label = "Sound level" }: LevelMeterProps) {
  const loudest = Math.max(...levels)
  return (
    <div className="cr-level" role="meter" aria-label={label} aria-valuemin={floor} aria-valuemax={0} aria-valuenow={Math.round(Math.max(floor, loudest))} aria-valuetext={loudest >= 0 ? "Clipping" : `${Math.round(loudest)} dB`}>
      {levels.map((level, i) => (
        <span className="cr-level-channel" key={i}>
          <span className="cr-level-fill" style={{ clipPath: `inset(${100 - reach(level)}% 0 0 0)` }} />
          {peaks[i] !== undefined && <span className="cr-level-peak" data-hot={peaks[i]! >= -3 || undefined} style={{ bottom: `${reach(peaks[i]!)}%` }} />}
        </span>
      ))}
      <span className="cr-level-scale small" aria-hidden>
        {[0, -12, -24, -36].map((db) => <span key={db} style={{ bottom: `${reach(db)}%` }}>{db}</span>)}
      </span>
    </div>
  )
}
