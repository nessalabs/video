import { useState } from "react"
import { Keyframes, type Keyframe } from "../../src/index.ts"

export default () => {
  const [points, setPoints] = useState<readonly Keyframe[]>([
    { id: "a", at: 20, value: 0 },
    { id: "b", at: 60, value: 100 },
    { id: "c", at: 150, value: 70 },
    { id: "d", at: 180, value: 0 },
  ])
  const [selected, setSelected] = useState("b")
  return <Keyframes label="Opacity" unit="%" length={192} points={points} selected={selected} onSelect={setSelected} onChange={(point) => setPoints(points.map((old) => (old.id === point.id ? point : old)))} />
}
