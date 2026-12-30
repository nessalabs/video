import { useState } from "react"
import { TrackHeader } from "../../src/index.ts"

export default () => {
  const [off, setOff] = useState(false)
  const [locked, setLocked] = useState(false)
  return (
    <div className="gl-narrow">
      <TrackHeader name="Picture" kind="picture" height={40} off={off} locked={locked} onOff={setOff} onLock={setLocked} />
      <TrackHeader name="Narration" kind="voice" height={40} off onOff={() => {}} onLock={() => {}} />
      <TrackHeader name="Music" kind="music" height={40} locked onOff={() => {}} onLock={() => {}} />
    </div>
  )
}
