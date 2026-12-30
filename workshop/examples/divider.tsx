import { useState } from "react"
import { Divider } from "../../src/index.ts"

export default () => {
  const [size, setSize] = useState(200)
  return (
    <div className="gl-split">
      <div style={{ width: size }} />
      <Divider label="Library width" direction="across" grows={1} size={size} min={80} max={320} normal={200} onSize={setSize} />
      <div />
    </div>
  )
}
