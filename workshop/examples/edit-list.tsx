import { useState } from "react"
import { EditList, rates, type Edit } from "../../src/index.ts"

export default () => {
  const [current, setCurrent] = useState("b")
  const [edits, setEdits] = useState<readonly Edit[]>([
    { id: "a", at: 70, name: "Cut “Um”", state: "kept" },
    { id: "b", at: 148, name: "Cut 1.2 s of silence", state: "suggested" },
    { id: "c", at: 312, name: "Cut “you know”", state: "suggested" },
    { id: "d", at: 401, name: "Cut 1.2 s of silence", state: "refused" },
  ])
  const answer = (state: Edit["state"]) => (id: string) => setEdits(edits.map((edit) => (edit.id === id ? { ...edit, state } : edit)))
  return <EditList title="4 cuts" edits={edits} rate={rates["24"]} current={current} onShow={setCurrent} onKeep={answer("kept")} onRefuse={answer("refused")} onUndo={answer("suggested")} onKeepAll={() => setEdits(edits.map((edit) => (edit.state === "suggested" ? { ...edit, state: "kept" } : edit)))} />
}
