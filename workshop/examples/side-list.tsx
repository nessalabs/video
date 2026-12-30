import { Box, Inbox, Users } from "lucide-react"
import { useState } from "react"
import { SideList } from "../../src/index.ts"

export default () => {
  const [current, setCurrent] = useState("characters")
  const [seasons, setSeasons] = useState(2)
  return <SideList label="Places" current={current} onPick={setCurrent} groups={[{ items: [{ id: "inbox", name: "Inbox", icon: <Inbox aria-hidden />, value: "4" }, { id: "characters", name: "Characters", icon: <Users aria-hidden /> }, { id: "assets", name: "Assets", icon: <Box aria-hidden /> }] }, { name: "Seasons", add: { name: "New season", onAdd: () => setSeasons(seasons + 1) }, items: Array.from({ length: seasons }, (_, i) => ({ id: `s${i + 1}`, name: `Season ${i + 1}` })) }]} />
}
