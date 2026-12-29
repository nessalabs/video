import { useState } from "react"
import { Button, Dialog } from "../../src/index.ts"

export default () => {
  const [open, setOpen] = useState(false)
  return (
    <Dialog title="Delete this project?" open={open} onOpenChange={setOpen} trigger={<Button>Delete project</Button>} actions={<><Button size="large" onClick={() => setOpen(false)}>Keep it</Button><Button look="main" size="large" onClick={() => setOpen(false)}>Delete</Button></>}>
      The project goes away. Your footage stays where it is.
    </Dialog>
  )
}
