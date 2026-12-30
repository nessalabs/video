import { useRef, useState } from "react"
import { Avatar, Page, type Block } from "../../src/index.ts"

const people = [{ id: "mara", name: "Mara Voss", note: "Main" }, { id: "june", name: "June Voss", note: "Main" }]
const first: readonly Block[] = [
  { kind: "head", text: "Boathouse kitchen", who: null, ref: "a" },
  { kind: "text", text: "Before dawn. The kettle has gone cold.", who: null, ref: "b" },
  { kind: "said", text: "You wrote it down.", who: "mara", ref: "c" },
]

export default () => {
  const [blocks, setBlocks] = useState(first)
  const made = useRef(0)
  const name = (who: string) => people.find(({ id }) => id === who)!.name.split(" ")[0]!
  return (
    <div style={{ paddingLeft: 32 }}>
      <Page
        label="Script"
        blocks={blocks}
        onChange={setBlocks}
        speakers={people}
        headFirst
        headName="Scene"
        hints={{ head: "Where it is", lead: "What happens", text: "What we see, or a name and a colon", said: "What they say" }}
        number={(at) => at + 1}
        sayer={(who) => <><Avatar name={name(who)} /><b className="cr-person">{name(who)}</b></>}
        onAsk={async () => [
          [{ kind: "text", text: "The phone rings, and nobody moves.", who: null, ref: null }],
          [{ kind: "said", text: "Then who was it?", who: "june", ref: null }],
        ]}
        fresh={() => `new-${(made.current += 1)}`}
      />
    </div>
  )
}
