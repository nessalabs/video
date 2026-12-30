import { useState } from "react"
import { rates, Timecode } from "../../src/index.ts"

export default () => {
  const [frame, setFrame] = useState(2023)
  return (
    <>
      <Timecode large frame={frame} rate={rates["24"]} onSeek={setFrame} />
      <Timecode frame={1800} rate={rates["29.97"]} />
    </>
  )
}
