import { useState } from "react"
import { NumberField } from "../../src/index.ts"

export default () => {
  const [size, setSize] = useState(100)
  const [volume, setVolume] = useState(-6)
  return (
    <>
      <NumberField label="Size" value={size} onChange={setSize} min={10} max={300} unit="%" />
      <NumberField label="Volume" value={volume} onChange={setVolume} min={-40} max={12} step={0.5} unit="dB" />
      <NumberField label="Locked" value={0} onChange={() => {}} unit="°" disabled />
    </>
  )
}
