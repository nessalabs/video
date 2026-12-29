import { useState } from "react"
import { Tabs } from "../../src/index.ts"

export default () => {
  const [tab, setTab] = useState("media")
  const panel = (text: string) => <p className="body gl-pad">{text}</p>
  return (
    <Tabs label="Library" value={tab} onChange={setTab} tabs={[
      { value: "media", name: "Media", panel: panel("Footage, voices and music.") },
      { value: "make", name: "Make", panel: panel("New shots and voices.") },
      { value: "words", name: "Captions", panel: panel("Everything that is said.") },
    ]} />
  )
}
