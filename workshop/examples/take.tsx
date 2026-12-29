import { useState } from "react"
import { Take } from "../../src/index.ts"
import { byId } from "../editor/sample.ts"

export default () => {
  const [playing, setPlaying] = useState(false)
  return (
    <div>
      <Take name="Slow drift above a sea of cloud" detail="Veo, 8 s" state="ready" poster="footage/clouds.jpg" playing={playing} onPlay={() => setPlaying(!playing)} />
      <Take name="We left the car at the last road sign" detail="ElevenLabs, 26 s" state="ready" peaks={byId("narration")!.peaks} />
      <Take name="Wind lifting sand off a ridge" detail="" state="making" elapsed="0:12" onStop={() => {}} />
      <Take name="Fog over the last town" detail="" state="stopping" />
      <Take name="A crowd at the last town" detail="" state="waiting" onStop={() => {}} />
      <Take name="Rain on the windscreen" detail="" state="failed" problem="The model stopped early." />
    </div>
  )
}
