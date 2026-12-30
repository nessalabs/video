import { useState } from "react"
import { Options, type OptionsProps } from "../../src/index.ts"

type Option = Parameters<OptionsProps["onUse"]>[0]
const text = (words: string): Option => [{ kind: "text", text: words, who: null, ref: null }]
const rounds = [
  [text("The phone rings, and nobody moves."), text("June walks out. Mara counts to ten, then follows.")],
  [text("The power goes. They finish the argument in the dark."), text("June tells the truth, to the wrong person.")],
]

export default () => {
  const [round, setRound] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [kept, setKept] = useState<readonly Option[]>([])
  const [chosen, setChosen] = useState<string | null>(null)
  if (chosen !== null) return <button type="button" className="cr-button label" data-look="quiet" onClick={() => setChosen(null)}>{chosen || "Ask"}</button>
  return (
    <Options
      now={{ phase: "offered", options: rounds[round % 2]! }}
      picked={picked}
      onPicked={setPicked}
      nameOf={(who) => who}
      isAside={(option) => kept.includes(option)}
      onUse={([one]) => setChosen(one!.text)}
      onAside={(option) => setKept([...kept, option])}
      onAgain={() => setRound(round + 1)}
      onClose={() => setChosen("")}
    />
  )
}
