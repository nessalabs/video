import { useState } from "react"
import { Switch } from "../../src/index.ts"

export default () => {
  const [on, setOn] = useState(true)
  return (
    <>
      <Switch label="Captions" on={on} onChange={setOn} />
      <Switch label="Loop" on={!on} onChange={(next) => setOn(!next)} />
      <Switch label="Locked" on={false} onChange={() => {}} disabled />
    </>
  )
}
