import { useState } from "react"
import { Amount, ColourField, Property, Section } from "../../src/index.ts"

export default () => {
  const [size, setSize] = useState(120)
  const [light, setLight] = useState(0)
  const [keyed, setKeyed] = useState(true)
  const [fill, setFill] = useState("#ffe14d")
  return (
    <Section name="Frame">
      <Amount name="Size" value={size} onChange={setSize} min={10} max={300} unit="%" normal={100} keyed={keyed} onKey={() => setKeyed(!keyed)} />
      <Amount name="Light" value={light} onChange={setLight} min={-100} max={100} normal={0} />
      <Property name="Fill"><ColourField label="Fill" value={fill} onChange={setFill} /></Property>
    </Section>
  )
}
