import { Ellipsis, Maximize, PanelRight, Plus, X } from "lucide-react"
import { useContext, useRef, useState, type ReactNode, type RefObject } from "react"
import { createPortal } from "react-dom"
import { Button, IconButton, Menu, Page, Tabs, walkLines, type Block, type PageHandle, type PageProps } from "../../src/index.ts"
import { toText, words } from "../../src/studio/model/page.ts"
import { Around, listed } from "./people.tsx"
import { firstName, newId, type Episode } from "./show.ts"

export type Cuts = { texts: readonly string[]; onTexts: (name: string, change: (texts: readonly string[]) => readonly string[]) => void; shelf?: readonly Episode[]; onReturn?: (id: string) => void }
export type WriteDeskProps = {
  active: boolean
  name: string
  header: ReactNode
  page: Omit<PageProps, "ref" | "onPlace" | "fresh" | "speakers" | "onAside" | "centred">
  hold: RefObject<PageHandle | null>
  cuts: Cuts
  plan?: ReactNode
  length?: string
  foot: (openFile: () => void) => ReactNode
  floating?: ReactNode
}

function save(name: string, text: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }))
  link.download = `${name || "Script"}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function WriteDesk({ active, name, header, page, hold, cuts, plan, length, foot, floating }: WriteDeskProps) {
  const { show, tools, alone, onAlone, onReading } = useContext(Around)
  const [beside, setBeside] = useState(false)
  const [part, setPart] = useState(plan ? "plan" : "aside")
  const file = useRef<HTMLInputElement>(null)
  const text = () => toText(page.blocks as readonly Block[], (id) => firstName(show.characters.find((one) => one.id === id)!))
  const aside = (words: string) => {
    cuts.onTexts("set aside", (texts) => [words, ...texts])
    setPart("aside")
    if (!alone) setBeside(true)
  }
  const away = (at: number) => cuts.onTexts("delete", (texts) => texts.filter((_, i) => i !== at))
  const count = words(page.blocks)
  const kept = (
    <div className="st-cuts">
      {!cuts.texts.length && !cuts.shelf?.length && <p className="st-quiet">Select words on the page and set them aside. They wait here until you want them back.</p>}
      {cuts.shelf?.map((one) => (
        <div key={one.id} className="st-cut">
          <p><b>{one.title}</b>{` and its ${one.scenes.length} ${one.scenes.length === 1 ? "scene" : "scenes"}`}</p>
          <Button look="bare" icon={<Plus aria-hidden />} onClick={() => cuts.onReturn!(one.id)}>Put back</Button>
        </div>
      ))}
      {cuts.texts.map((words, i) => (
        <div key={`${i}${words}`} className="st-cut" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", words)}>
          <p>{words}</p>
          <span>
            <Button look="bare" icon={<Plus aria-hidden />} onClick={() => (away(i), hold.current?.put(words))}>Put back</Button>
            <IconButton name="Delete for good" onClick={() => away(i)}><X aria-hidden /></IconButton>
          </span>
        </div>
      ))}
    </div>
  )
  return (
    <div className="st-write" data-beside={(beside && !alone) || undefined} data-alone={alone || undefined}>
      {active && tools && createPortal(
        <>
          <span className="st-words small st-quiet">{count === 1 ? "1 word" : `${count} words`}{length && `, ${length}`}</span>
          <IconButton name="Beside the page" aria-expanded={beside} onClick={() => setBeside(!beside)}><PanelRight aria-hidden /></IconButton>
          <IconButton name="Only the page" keys="⌘." onClick={() => onAlone(true)}><Maximize aria-hidden /></IconButton>
          <Menu align="end" items={[{ name: "Open a file", onSelect: () => file.current?.click() }, { name: "Copy all of it", disabled: !count, onSelect: () => void navigator.clipboard?.writeText(text()) }, { name: "Save as text", disabled: !count, onSelect: () => save(name, text()) }]}>
            <IconButton name="More"><Ellipsis aria-hidden /></IconButton>
          </Menu>
        </>,
        tools,
      )}
      <input ref={file} type="file" hidden aria-label="Open a file" accept=".txt,.md,.fountain,text/plain" onChange={(event) => {
        void event.target.files?.[0]?.text().then((read) => hold.current?.put(read, true))
        event.target.value = ""
      }} />
      <div className="st-floats">
        <article className="st-page st-sheet" onKeyDown={walkLines}>
          {header}
          <Page {...page} ref={hold} speakers={listed(show)} onAside={aside} centred={alone} onPlace={onReading} fresh={() => newId("written")} />
          <div className="st-foot">{foot(() => file.current?.click())}</div>
        </article>
        {floating}
      </div>
      {beside && !alone && (
        <aside className="st-beside" aria-label="Beside the page">
          {plan ? <Tabs label="Beside the page" value={part} onChange={setPart} tabs={[{ value: "plan", name: "Plan", panel: plan }, { value: "aside", name: "Set aside", panel: kept }]} /> : <><h2 className="heading">Set aside</h2>{kept}</>}
        </aside>
      )}
    </div>
  )
}
