import { useState } from "react"
import { Transcript } from "../../src/index.ts"
import { speech } from "../editor/sample.ts"

export default () => {
  const [cut, setCut] = useState<readonly string[]>([speech.words[11]!.id])
  const [playhead, setPlayhead] = useState(speech.words[14]!.from)
  const words = speech.words.map((word) => ({ ...word, cut: cut.includes(word.id) }))
  return <Transcript speech={[{ id: "narration", speaker: "Narration", words }]} playhead={playhead} onSeek={setPlayhead} onCut={(ids, on) => setCut(on ? [...cut, ...ids] : cut.filter((id) => !ids.includes(id)))} />
}
