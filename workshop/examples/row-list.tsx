import { X } from "lucide-react"
import { IconButton, RowList } from "../../src/index.ts"

const remove = <IconButton name="Remove"><X aria-hidden /></IconButton>

export default () => (
  <RowList
    label="People"
    columns={["Name", "Role", "Scenes"]}
    onOpen={() => {}}
    rows={[{ id: "mara", name: "Mara Voss", values: ["Main", 7], actions: remove }, { id: "idris", name: "Idris Kole", values: ["Main", 3], actions: remove }, { id: "bram", name: "Bram Teller", values: ["Side", 2], actions: remove }]}
  />
)
