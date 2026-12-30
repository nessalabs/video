import { Plus } from "lucide-react"
import { useContext, useMemo, useState } from "react"
import { Button, Chat, Select, type ChatMessage } from "../../src/index.ts"
import { useHearing } from "./edit-panel.tsx"
import { asAsset, asCharacter, shape, type Made } from "./drafting.ts"
import { Around, listed, personIn } from "./people.tsx"
import { newId, second, type Show } from "./show.ts"
import { AssetPicture, Portrait } from "./stage-view.tsx"
import type { useShow } from "./store.ts"

const kinds: readonly Made["kind"][] = ["Character", "Place", "Prop", "Sound"]

export function CreatePlace({ store }: { store: ReturnType<typeof useShow> }) {
  const { show, change } = store
  const { go } = useContext(Around)
  const [made, setMade] = useState<Made | null>(null)
  const [messages, setMessages] = useState<readonly ChatMessage[]>([])
  const [thinking, setThinking] = useState(false)
  const { hearing, hear, stop } = useHearing()
  const id = useMemo(() => newId("made"), [])
  const say = (text: string) => {
    setMessages((all) => [...all, { id: newId("said"), by: "you", text }])
    setThinking(true)
    setTimeout(() => {
      const next = shape(made, text, show)
      setMade(next.made)
      setMessages((all) => [...all, { id: newId("reply"), by: "agent", text: next.says }])
      setThinking(false)
    }, 500)
  }
  const add = () => {
    if (!made) return
    const person = made.kind === "Character"
    change(`new ${made.kind.toLowerCase()}`, (all) => (person ? { ...all, look: { ...all.look, [id]: made.look }, characters: [...all.characters, asCharacter(made, id)] } : { ...all, assets: [...all.assets, asAsset(made, id)] }))
    go(person ? "character" : "asset", { open: id })
  }
  const trial: Show | null = made && { ...show, look: { ...show.look, [id]: made.look }, characters: [...show.characters, asCharacter(made, id)], parts: { ...show.parts, ...made.parts } }
  const canAdd = made && (made.kind === "Character" || made.kind === "Sound" || made.draws)
  return (
    <div className="st-create">
      <div className="st-made">
        {made && trial && (
          <>
            <div className="st-made-picture">
              {made.kind === "Character" ? <Portrait who={id} show={trial} tall /> : made.kind === "Sound" ? (
                <Button size="large" onClick={() => (hearing ? stop() : hear("made", { sound: made.sound ?? "drone", volume: -8, fade: 0.2, length: 4 * second }, 1))}>{hearing ? "Stop" : "Play"}</Button>
              ) : <AssetPicture asset={asAsset(made, id)} show={trial} />}
            </div>
            <div className="st-made-bar">
              <input className="cr-field" aria-label="Name" value={made.name} onChange={(event) => setMade({ ...made, name: event.target.value })} />
              <Select label="Kind" value={made.kind} options={kinds.map((kind) => ({ value: kind, name: kind }))} onChange={(kind) => setMade({ ...made, kind: kind as Made["kind"] })} />
              <Button look="main" icon={<Plus aria-hidden />} disabled={!canAdd} onClick={add}>Add to {show.name}</Button>
            </div>
          </>
        )}
      </div>
      <div className="st-create-chat">
        <Chat label="Describe it" messages={messages} people={listed(show)} person={personIn} thinking={thinking} placeholder={made ? "What should be different" : "A tall diver in a red raincoat, or a green kettle"} onSend={say} />
      </div>
    </div>
  )
}
