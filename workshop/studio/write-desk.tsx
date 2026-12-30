import { Ellipsis, Plus, X } from "lucide-react"
import { useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { createPortal } from "react-dom"
import { Button, IconButton, Menu, Page, walkLines, type PageHandle, type PageProps } from "../../src/index.ts"
import { toText, words } from "../../src/studio/model/page.ts"
import { saidOn } from "../../src/studio/model/script-page.ts"
import { ideas } from "./ideas.ts"
import { Around, listed } from "./people.tsx"
import { firstName, newId, type Episode } from "./show.ts"
import type { useShow } from "./store.ts"

export type Cuts = { texts: readonly string[]; onTexts: (name: string, change: (texts: readonly string[]) => readonly string[]) => void; shelf?: readonly Episode[]; onReturn?: (id: string) => void }
export type WriteDeskProps = {
  store: ReturnType<typeof useShow>
  active: boolean
  name: string
  header: ReactNode
  page: Omit<PageProps, "ref" | "onPlace" | "fresh" | "speakers" | "onAside" | "onAsk" | "aside" | "centred">
  hold: RefObject<PageHandle | null>
  cuts: Cuts
  plan?: ReactNode
  episodes?: ReactNode
  length?: string
  corner?: ReactNode
  add: { name: string; onAdd: () => void }
  foot?: (openFile: () => void) => ReactNode
  floating?: ReactNode
}

function save(name: string, text: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }))
  link.download = `${name || "Script"}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function WriteDesk({ store, active, name, header, page, hold, cuts, plan, episodes, length, corner, add, foot, floating }: WriteDeskProps) {
  const { show, go, tools, alone, onAlone, onReading } = useContext(Around)
  const [beside, setBeside] = useState<"plan" | "episodes" | "aside" | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const text = () => toText(saidOn(page.blocks), (id) => firstName(show.characters.find((one) => one.id === id)!))
  const frame = useRef<HTMLDivElement>(null)
  const [notice, setNotice] = useState(0)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(0), 5000)
    return () => clearTimeout(timer)
  }, [notice])
  const aside = (words: string) => {
    cuts.onTexts("set aside", (texts) => [words, ...texts])
    if (beside === "aside") return
    if (!alone && frame.current!.clientWidth > 1016) setBeside("aside")
    else setNotice((n) => n + 1)
  }
  const away = (at: number) => cuts.onTexts("delete", (texts) => texts.filter((_, i) => i !== at))
  const { headFirst } = page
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
          <p>{words.replace(/\n+/g, "\n")}</p>
          <span>
            <Button look="bare" icon={<Plus aria-hidden />} onClick={() => (away(i), hold.current?.put(words))}>Put back</Button>
            <IconButton name="Delete for good" onClick={() => away(i)}><X aria-hidden /></IconButton>
          </span>
        </div>
      ))}
    </div>
  )
  return (
    <div className="st-write" ref={frame} data-beside={(beside && !alone) || undefined} data-alone={alone || undefined}>
      {active && tools && createPortal(
        <>
          {corner}
          <Menu
            align="end"
            items={[
              { name: store.last ? `Undo ${store.last}` : "Undo", keys: "⌘Z", disabled: !store.last, onSelect: store.undo },
              { name: store.next ? `Redo ${store.next}` : "Redo", keys: "⇧⌘Z", disabled: !store.next, onSelect: store.redo },
              "divider",
              { name: add.name, onSelect: add.onAdd },
              ...(plan ? [{ name: "Plan", onSelect: () => setBeside("plan") }] : []),
              ...(episodes ? [{ name: "Episodes", onSelect: () => setBeside("episodes") }] : []),
              { name: "Set aside", onSelect: () => setBeside("aside") },
              { name: "Only the page", keys: "⌘.", onSelect: () => onAlone(true) },
              "divider",
              { name: "Open a file", onSelect: () => file.current?.click() },
              { name: "Copy all of it", disabled: !count, onSelect: () => void navigator.clipboard?.writeText(text()) },
              { name: "Save as text", disabled: !count, onSelect: () => save(name, text()) },
            ]}
          >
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
        <article
          className="st-page st-sheet"
          onKeyDown={walkLines}
          onMouseDown={(event) => {
            const target = event.target as HTMLElement
            const last = event.currentTarget.querySelector(".cr-block:last-child")
            if (event.button || !last || target.closest("button, .st-words") || !(target === event.currentTarget || target.closest(".st-foot")) || event.clientY < last.getBoundingClientRect().bottom) return
            event.preventDefault()
            hold.current?.end()
          }}
        >
          {header}
          <Page {...page} ref={hold} speakers={listed(show)} onAside={aside} aside={cuts.texts} onAsk={(question, page, at, turn) => new Promise((done) => setTimeout(() => done(ideas(show, page, at, question, turn, !!page.length )), 900))} centred={alone} onPlace={onReading} fresh={() => newId("written")} />
          <div className="st-foot">{foot?.(() => file.current?.click())}{count > 0 && <span className="st-words small st-quiet">{count === 1 ? "1 word" : `${count} words`}{length && `, ${length}`}</span>}</div>
        </article>
        {notice > 0 && <div className="st-notice"><div className="cr-float label" role="status">Set aside{!alone && <Button look="bare" onClick={() => (setNotice(0), setBeside("aside"))}>Show</Button>}</div></div>}
        {floating}
      </div>
      {beside && !alone && (
        <aside className="st-beside" aria-label="Beside the page">
          <header><h2 className="heading">{{ plan: "Plan", episodes: "Episodes", aside: "Set aside" }[beside]}</h2><span className="st-gap" />{beside === "aside" && <Button look="bare" onClick={() => go("aside", { season: null })}>See all</Button>}<IconButton name="Close" onClick={() => setBeside(null)}><X aria-hidden /></IconButton></header>
          {{ plan, episodes, aside: kept }[beside]}
        </aside>
      )}
    </div>
  )
}
