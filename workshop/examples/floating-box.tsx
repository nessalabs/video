import { useState } from "react"
import { FloatingBox, MentionBox } from "../../src/index.ts"

export default () => {
  const [text, setText] = useState("")
  return (
    <div className="body" style={{ height: 208, overflow: "auto" }} tabIndex={0} role="region" aria-label="Notes">
      {["The kettle has gone cold.", "Mara has the chart open.", "Idris will not sit down.", "A page is missing.", "Nobody says so.", "The light goes out."].map((line) => <p key={line}>{line}</p>)}
      <FloatingBox name="What happens next" needed={!!text}>
        <MentionBox label="What happens next" placeholder="What happens next" value={text} onChange={setText} onSend={() => setText("")} people={[]} />
      </FloatingBox>
    </div>
  )
}
