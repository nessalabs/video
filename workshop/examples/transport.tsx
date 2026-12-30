import { useState } from "react"
import { rates, Transport } from "../../src/index.ts"

export default () => {
  const [frame, setFrame] = useState(260)
  const [playing, setPlaying] = useState(false)
  const [looping, setLooping] = useState(false)
  return <Transport frame={frame} length={640} rate={rates["24"]} playing={playing} looping={looping} onPlay={setPlaying} onSeek={setFrame} onLoop={setLooping} />
}
