import { useState } from "react"
import { Pacing } from "../../src/index.ts"

export default () => {
  const [current, setCurrent] = useState("2")
  return <Pacing current={current} onPick={setCurrent} scenes={[{ id: "1", name: "Kitchen", length: 11, tension: 0.3, value: "11 s" }, { id: "2", name: "The pier", length: 13, tension: 0.85, value: "13 s" }, { id: "3", name: "Radio room", length: 10, tension: 0.5, value: "10 s" }]} />
}
