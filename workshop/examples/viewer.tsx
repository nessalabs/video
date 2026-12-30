import { useState } from "react"
import { Viewer, type Box } from "../../src/index.ts"

export default () => {
  const [box, setBox] = useState<Box>({ x: 0.56, y: 0.1, width: 0.36, height: 0.36 })
  return (
    <Viewer aspect={16 / 9} guides box={box} boxLabel="Picture in picture" onBox={setBox}>
      <img src="footage/sea.jpg" alt="Open water at sunset" />
      <img src="footage/dunes.jpg" alt="Dunes" style={{ position: "absolute", left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />
    </Viewer>
  )
}
