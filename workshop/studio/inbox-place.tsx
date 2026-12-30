import { Inbox, X } from "lucide-react"
import { useContext, useRef, useState, type DragEvent } from "react"
import { FloatingBox, IconButton, MentionBox, RowList, Select } from "../../src/index.ts"
import { Around, listed } from "./people.tsx"
import { assetOf, characterOf, firstName, newId, type Episode, type Item, type Show } from "./show.ts"
import type { useShow } from "./store.ts"

const kinds = ["Note", "Story idea", "Picture", "Sound", "Video", "Script"]

export function sortItem(show: Show, text: string, file: boolean, episode: Episode | undefined): Pick<Item, "kind" | "filed" | "to"> {
  const lower = text.toLowerCase()
  const kind = /\.(wav|mp3|aiff?|m4a)$/.test(lower) ? "Sound" : /\.(png|jpe?g|webp|heic|gif)$/.test(lower) ? "Picture" : /\.(mp4|mov|webm)$/.test(lower) ? "Video" : /\.(txt|md|pdf|fdx|docx?)$/.test(lower) ? "Script" : /\b(what if|maybe|idea)\b/.test(lower) ? "Story idea" : "Note"
  const asset = show.assets.find(({ name }) => name.toLowerCase().split(/\s+/).some((word) => word.length > 3 && word !== "room" && lower.includes(word)))
  if (asset) return { kind, filed: asset.name, to: { kind: "asset", open: asset.id } }
  const who = show.characters.find((one) => new RegExp(`(^|[^\\p{L}])${firstName(one).toLowerCase()}([^\\p{L}]|$)`, "u").test(lower))
  if (who) return { kind, filed: who.name, to: { kind: "character", open: who.id } }
  if (episode && !file) return { kind, filed: episode.title, to: { kind: "season", open: episode.id } }
  return { kind, filed: null, to: null }
}

export function InboxPlace({ store, episode, tucked, onTuck }: { store: ReturnType<typeof useShow>; episode: Episode | undefined; tucked: boolean; onTuck: (tucked: boolean) => void }) {
  const { show, change } = store
  const { go } = useContext(Around)
  const [draft, setDraft] = useState("")
  const page = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const put = (texts: readonly string[], file: boolean) => {
    const items = texts.map((text): Item => ({ id: newId("item"), text, when: "Now", ...sortItem(show, text, file, episode) }))
    change("inbox", (all) => ({ ...all, inbox: [...items, ...all.inbox] }))
    setDraft("")
    page.current?.parentElement?.scrollTo({ top: 0 })
  }
  const drop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    const files = [...event.dataTransfer.files].map(({ name }) => name)
    const text = event.dataTransfer.getData("text/plain").trim()
    if (files.length) put(files, true)
    else if (text) put([text], false)
  }
  const open = ({ to, filed }: Item) => {
    if (!to) return
    if (to.kind === "character" && characterOf(show, to.open)) go("character", { open: to.open, section: filed?.endsWith("Looks") ? "looks" : "overview" })
    else if (to.kind === "asset" && assetOf(show, to.open)) go("asset", { open: to.open })
    else if (to.kind === "script") go("script", { episode: show.seasons.flatMap(({ episodes }) => episodes).find(({ scenes }) => scenes.some(({ id }) => id === to.open))?.id, section: to.open })
    else go("script", { episode: to.open })
  }
  return (
    <div ref={page} className="st-floats" data-over={over || undefined} onDragOver={(event) => (event.preventDefault(), setOver(true))} onDragLeave={(event) => event.currentTarget.contains(event.relatedTarget as Node | null) || setOver(false)} onDrop={drop}>
      <article className="st-page st-inbox">
      <h1 className="title">Inbox</h1>
      <RowList
        label="Inbox"
        rows={show.inbox.map((item) => ({
          id: item.id,
          name: item.text,
          values: [
            <Select key="kind" look="bare" label={`Kind of ${item.text}`} value={item.kind} options={kinds.map((kind) => ({ value: kind, name: kind }))} onChange={(kind) => change("kind", (all) => ({ ...all, inbox: all.inbox.map((one) => (one.id === item.id ? { ...one, kind } : one)) }))} />,
            item.filed ? <button key="filed" type="button" className="st-link" onClick={() => open(item)}>{item.filed}</button> : "Not sure where",
            item.when,
          ],
          actions: <IconButton name="Remove" onClick={() => change("inbox", (all) => ({ ...all, inbox: all.inbox.filter(({ id }) => id !== item.id) }))}><X aria-hidden /></IconButton>,
        }))}
      />
      </article>
      <FloatingBox name="Add to the inbox" icon={<Inbox aria-hidden />} tucked={tucked} onTuck={onTuck}>
        <MentionBox label="Add to the inbox" placeholder="Write something, or drop files here" value={draft} onChange={setDraft} onSend={(text) => put([text], false)} people={listed(show)} />
      </FloatingBox>
    </div>
  )
}
