import { Magnet, Scissors, Trash2 } from "lucide-react"
import { useState } from "react"
import { IconButton } from "../../src/index.ts"

export default () => {
  const [snapping, setSnapping] = useState(true)
  return (
    <>
      <IconButton name="Split" keys="S"><Scissors aria-hidden /></IconButton>
      <IconButton name="Snapping" keys="N" on={snapping} onClick={() => setSnapping(!snapping)}><Magnet aria-hidden /></IconButton>
      <IconButton name="Delete" keys="⌫" disabled><Trash2 aria-hidden /></IconButton>
    </>
  )
}
