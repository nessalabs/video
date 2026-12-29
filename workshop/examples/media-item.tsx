import { useState } from "react"
import { MediaItem } from "../../src/index.ts"
import { byId } from "../editor/sample.ts"

const [dunes, night, narration] = ["dunes", "night", "narration"].map((id) => byId(id)!)

export default () => {
  const [selected, setSelected] = useState("dunes")
  const pick = (id: string) => ({ selected: selected === id, onSelect: () => setSelected(id) })
  return (
    <div className="gl-media">
      <MediaItem name="Dunes, first light" kind="picture" length="0:08" strip={dunes!.strip} {...pick("dunes")} />
      <MediaItem name="Last town" kind="picture" length="0:08" strip={night!.strip} {...pick("night")} />
      <MediaItem name="Narration" kind="voice" length="0:26" peaks={narration!.peaks} {...pick("narration")} />
      <MediaItem name="Drone pass" kind="picture" length="0:06" missing {...pick("drone")} />
    </div>
  )
}
