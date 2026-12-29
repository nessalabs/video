import { useState } from "react"
import { CameraMap } from "../../src/index.ts"

export default () => {
  const [aim, setAim] = useState({ angle: 28, distance: 3.2 })
  return <CameraMap people={[{ id: "mara", name: "Mara", x: -0.7, z: 0, turn: 60 }, { id: "june", name: "June", x: 0.7, z: 0.2, turn: -60 }]} on={{ x: 0, z: 0.1 }} {...aim} zoom={35} onMove={setAim} />
}
