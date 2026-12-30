import { useState } from "react"
import { Chat, type ChatMessage } from "../../src/index.ts"

const start: readonly ChatMessage[] = [
  { id: "1", by: "you", text: "Three rain sounds for @mara walking home" },
  { id: "2", by: "agent", text: "Here are three. Pick one and it goes under the scene.", options: [{ id: "a", name: "On tin" }, { id: "b", name: "On water" }, { id: "c", name: "Far away" }] },
]

export default () => {
  const [messages, setMessages] = useState(start)
  return (
    <div style={{ height: 208 }}>
      <Chat
        label="Message"
        messages={messages}
        people={[{ id: "mara", name: "Mara Voss" }]}
        placeholder="Say what should change"
        onSend={(text) => setMessages([...messages, { id: `${messages.length + 1}`, by: "you", text }])}
        onPick={(id, picked) => setMessages(messages.map((one) => (one.id === id ? { ...one, picked } : one)))}
      />
    </div>
  )
}
