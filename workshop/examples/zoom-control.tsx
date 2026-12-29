import { useState } from "react"
import { ZoomControl } from "../../src/index.ts"

export default () => {
  const [zoom, setZoom] = useState(2)
  return <ZoomControl value={zoom} min={0.4} max={24} onChange={setZoom} onFit={() => setZoom(1)} />
}
