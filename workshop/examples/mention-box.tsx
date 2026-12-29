import { useState } from "react"
import { MentionBox } from "../../src/index.ts"

export default () => {
  const [text, setText] = useState("")
  const [sent, setSent] = useState("")
  return (
    <div>
      <MentionBox label="Note" placeholder="Type @ to name someone" value={text} onChange={setText} onSend={(said) => (setSent(said), setText(""))} people={[{ id: "mara", name: "Mara Voss", note: "Main" }, { id: "idris", name: "Idris Kole", note: "Main" }, { id: "bram", name: "Bram Teller", note: "Side" }]} />
      {sent && <p className="body">{sent}</p>}
    </div>
  )
}
