import { useState } from "react"
import { CaptionPicker } from "../../src/index.ts"

export default () => {
  const [look, setLook] = useState("plain")
  return <CaptionPicker value={look} onChange={setLook} words={["the", "sand", "holds"]} picture="footage/ridges.jpg" />
}
