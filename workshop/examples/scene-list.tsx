import { useState } from "react"
import { SceneList } from "../../src/index.ts"

export default () => {
  const [current, setCurrent] = useState("a")
  return (
    <SceneList
      current={current}
      onPick={setCurrent}
      onOpen={(_, shot) => shot && setCurrent(shot)}
      menuFor={(id) => [{ name: "Focus", keys: "F", onSelect: () => setCurrent(id) }]}
      scenes={[
        { id: "1", number: 1, name: "Boathouse kitchen", value: "Video", shots: [{ id: "a", label: "1A", name: "The table between them" }, { id: "b", label: "1B", name: "Idris, against the window" }] },
        { id: "2", number: 2, name: "The pier", value: "Draft", shots: [{ id: "c", label: "2A", name: "The lighthouse behind", value: "Okay" }] },
      ]}
    />
  )
}
