import { useState } from "react"
import { Button, FocusWindow } from "../../src/index.ts"

export default () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open the scene</Button>
      <FocusWindow name="The pier" open={open} onClose={() => setOpen(false)} bar={<span className="heading">2  The pier</span>} actions={<Button look="main" onClick={() => setOpen(false)}>Okay</Button>}>
        <p className="body" style={{ padding: "0 12px" }}>One thing in focus. Escape goes back.</p>
      </FocusWindow>
    </>
  )
}
