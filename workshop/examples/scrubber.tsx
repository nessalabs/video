import { useState } from "react"
import { rates, Scrubber } from "../../src/index.ts"

export default () => {
  const [frame, setFrame] = useState(260)
  return <Scrubber frame={frame} length={640} rate={rates["24"]} onSeek={setFrame} marks={[{ at: 92, name: "Dunes" }, { at: 392, name: "Open water" }]} />
}
