import { useState } from "react"
import { Slider } from "../../src/index.ts"

export default () => {
  const [opacity, setOpacity] = useState(72)
  const [warmth, setWarmth] = useState(18)
  return (
    <>
      <Slider label="Opacity" value={opacity} onChange={setOpacity} say={(n) => `${n}%`} />
      <Slider label="Warmth" value={warmth} onChange={setWarmth} min={-100} max={100} origin={0} />
      <Slider label="Locked" value={40} onChange={() => {}} disabled />
    </>
  )
}
