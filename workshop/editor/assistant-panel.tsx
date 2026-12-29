import { ArrowUp } from "lucide-react"
import { useState } from "react"
import { EditList, IconButton, type EditListProps } from "../../src/index.ts"

export function AssistantPanel(props: Omit<EditListProps, "title">) {
  const [said, setSaid] = useState<readonly string[]>([])
  const [draft, setDraft] = useState("")
  const send = () => {
    if (!draft.trim()) return
    setSaid([...said, draft.trim()])
    setDraft("")
  }
  return (
    <div className="ed-assistant">
      <div className="ed-talk">
        <p className="ed-asked body">Cut the filler words and the long pauses.</p>
        <EditList title={`${props.edits.length} cuts`} {...props} />
        {said.map((text, i) => (
          <div key={i} className="ed-turn">
            <p className="ed-asked body">{text}</p>
            <p className="body">The assistant isn’t connected in this design yet.</p>
          </div>
        ))}
      </div>
      <div className="ed-ask">
        <textarea className="body" rows={1} aria-label="Ask for an edit" placeholder="Ask for an edit" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          send()
        }} />
        <IconButton name="Send" keys="↵" look="main" disabled={!draft.trim()} onClick={send}><ArrowUp aria-hidden /></IconButton>
      </div>
    </div>
  )
}
