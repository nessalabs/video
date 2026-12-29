import { Box, Inbox, Users } from "lucide-react"
import { useState } from "react"
import { SideList } from "../../src/index.ts"

export default () => {
  const [current, setCurrent] = useState("characters")
  return <SideList label="Places" current={current} onPick={setCurrent} groups={[{ items: [{ id: "inbox", name: "Inbox", icon: <Inbox aria-hidden />, value: "4" }, { id: "characters", name: "Characters", icon: <Users aria-hidden /> }, { id: "assets", name: "Assets", icon: <Box aria-hidden /> }] }, { name: "Seasons", items: [{ id: "s1", name: "Season 1" }, { id: "s2", name: "Season 2" }] }]} />
}
