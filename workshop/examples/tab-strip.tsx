import { FileText, Inbox } from "lucide-react"
import { useState } from "react"
import { TabStrip } from "../../src/index.ts"

export default () => {
  const [tabs, setTabs] = useState([{ id: "1", name: "3  The wrong light", icon: <FileText aria-hidden /> }, { id: "2", name: "Mara Voss" }])
  const [active, setActive] = useState("1")
  const close = (id: string) => {
    const rest = tabs.filter((tab) => tab.id !== id)
    if (!rest.length) return
    setTabs(rest)
    if (id === active) setActive(rest[0]!.id)
  }
  const add = () => {
    const id = `${Date.now()}`
    setTabs([...tabs, { id, name: "Inbox", icon: <Inbox aria-hidden /> }])
    setActive(id)
  }
  return <TabStrip label="Open tabs" tabs={tabs} active={active} onPick={setActive} onClose={close} onNew={add} />
}
