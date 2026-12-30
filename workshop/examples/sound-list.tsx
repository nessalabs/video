import { useState } from "react"
import { SoundList, TextField } from "../../src/index.ts"

const sounds = [["rain", "Rain", "0:08"], ["wind", "Wind", "0:08"], ["steps", "Footsteps", "0:04"], ["door", "Door", "0:02"]].map(([id, name, length]) => ({ id: id!, name: name!, length: length! }))

export default () => {
  const [find, setFind] = useState("")
  const [hearing, setHearing] = useState<string | null>(null)
  const [added, setAdded] = useState("")
  return (
    <div className="gl-sounds">
      <TextField label="Find or describe a sound" placeholder="Find or describe a sound" value={find} onChange={(event) => setFind(event.target.value)} />
      <SoundList sounds={sounds} find={find} hearing={hearing} onHear={setHearing} onAdd={setAdded} onMake={setAdded} />
      <output className="small">{added && `Added ${added}`}</output>
    </div>
  )
}
