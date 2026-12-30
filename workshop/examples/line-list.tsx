import { useState } from "react"
import { LineList } from "../../src/index.ts"

export default () => {
  const [lines, setLines] = useState<readonly string[]>(["The letter arrives.", "Nobody opens it."])
  return <LineList label="What happens" lines={lines} onChange={setLines} add="Add what happens" placeholder="The first thing that happens" />
}
