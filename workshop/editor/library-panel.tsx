import { LayoutGrid, List, Search } from "lucide-react"
import { useState } from "react"
import { clock, IconButton, mediaDrag, MediaItem, TextField } from "../../src/index.ts"
import { rate, type Media } from "./sample.ts"

export function LibraryPanel({ items, onAdd }: { items: readonly Media[]; onAdd: (item: Media) => void }) {
  const [find, setFind] = useState("")
  const [rows, setRows] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const found = items.filter((item) => item.name.toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <>
      <div className="ed-find">
        <Search aria-hidden />
        <TextField label="Search media" placeholder="Search" type="search" value={find} onChange={(event) => setFind(event.target.value)} />
        <IconButton name={rows ? "Show as grid" : "Show as list"} onClick={() => setRows(!rows)}>{rows ? <LayoutGrid aria-hidden /> : <List aria-hidden />}</IconButton>
      </div>
      <div className="ed-media" data-rows={rows || undefined}>
        {found.map((item) => (
          <MediaItem
            key={item.id}
            name={item.name}
            kind={item.kind}
            length={clock(item.length, rate)}
            strip={item.strip}
            peaks={item.peaks}
            missing={item.missing}
            view={rows ? "row" : "grid"}
            selected={selected === item.id}
            onSelect={() => setSelected(item.id)}
            onAdd={() => onAdd(item)}
            onDragStart={(event) => {
              event.dataTransfer.setData(mediaDrag, item.id)
              event.dataTransfer.effectAllowed = "copy"
              setSelected(item.id)
            }}
          />
        ))}
      </div>
      {!found.length && <p className="ed-empty body">Nothing here is called “{find}”.</p>}
    </>
  )
}
