import { useState } from "react"
import { Clip } from "../../src/index.ts"
import { byId } from "../editor/sample.ts"

const [dunes, narration, score] = ["dunes", "narration", "score"].map((id) => byId(id)!)
const at = { track: "", start: 0, sourceStart: 0, pixelsPerFrame: 1.6 }

export default () => {
  const [selected, setSelected] = useState("dunes")
  const pick = (id: string) => ({ id, selected: selected === id, onGrip: () => setSelected(id) })
  return (
    <>
      <Clip {...at} {...pick("dunes")} kind="picture" name="Dunes, first light" height={64} length={192} sourceLength={192} strip={dunes!.strip} />
      <Clip {...at} {...pick("narration")} kind="voice" name="Narration" height={48} length={192} sourceLength={narration!.length} peaks={narration!.peaks} />
      <Clip {...at} {...pick("score")} kind="music" name="Slow walk" height={48} length={192} sourceLength={score!.length} peaks={score!.peaks} />
      <Clip {...at} {...pick("title")} kind="words" name="Two days in the dunes" height={28} length={192} sourceLength={null} />
      <Clip {...at} {...pick("making")} kind="picture" name="Wind on a ridge" height={64} length={192} sourceLength={null} state="making" progress={0.42} />
      <Clip {...at} {...pick("missing")} kind="picture" name="Drone pass" height={64} length={192} sourceLength={null} state="missing" />
    </>
  )
}
