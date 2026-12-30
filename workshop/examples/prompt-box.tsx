import { useState } from "react"
import { PromptBox } from "../../src/index.ts"

const options = (names: string[]) => names.map((name) => ({ value: name, name }))

export default () => {
  const [prompt, setPrompt] = useState("Wind lifting sand off a ridge at dusk, slow push in")
  const [framed, setFramed] = useState(true)
  const [choice, setChoice] = useState<Record<string, string>>({ model: "Seedance", length: "8 s", shape: "16:9" })
  return (
    <PromptBox
      value={prompt}
      onChange={setPrompt}
      onMake={() => setPrompt("")}
      frame={framed ? { src: "footage/dunes.jpg", name: "First frame" } : null}
      onFrame={() => setFramed(true)}
      onClearFrame={() => setFramed(false)}
      choices={[
        { id: "model", label: "Model", value: choice.model!, options: options(["Seedance", "Veo", "Kling"]) },
        { id: "length", label: "Length", value: choice.length!, options: options(["4 s", "6 s", "8 s"]) },
        { id: "shape", label: "Shape", value: choice.shape!, options: options(["16:9", "9:16", "1:1"]) },
      ]}
      onChoice={(id, value) => setChoice({ ...choice, [id]: value })}
    />
  )
}
