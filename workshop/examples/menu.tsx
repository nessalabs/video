import { Copy, Scissors, Trash2 } from "lucide-react"
import { Button, Menu, type MenuItem } from "../../src/index.ts"

const items: MenuItem[] = [
  { name: "Split at playhead", keys: "S", icon: <Scissors /> },
  { name: "Duplicate", keys: "⌘D", icon: <Copy /> },
  "divider",
  { name: "Delete", keys: "⌫", icon: <Trash2 /> },
]

export default () => (
  <>
    <Menu items={items}><Button>Click</Button></Menu>
    <Menu items={items} on="right-click"><Button look="bare">Right-click</Button></Menu>
  </>
)
