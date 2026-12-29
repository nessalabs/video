import { useEffect, useState } from "react"
import { RecordButton } from "../../src/index.ts"

export default () => {
  const [at, setAt] = useState<number | null>(null)
  const recording = at !== null
  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => setAt((now) => (now === null ? null : now + 0.1)), 100)
    return () => clearInterval(timer)
  }, [recording])
  return <RecordButton recording={recording} length={(at ?? 0).toFixed(1)} budget="4.0 s" part={(at ?? 0) / 4} over={(at ?? 0) > 4} onStart={() => setAt(0)} onEnd={() => setAt(null)} />
}
