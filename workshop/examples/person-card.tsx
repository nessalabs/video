import { PersonCard } from "../../src/index.ts"

export default () => (
  <p className="body">
    The lamp goes out, and <PersonCard name="Bram" card={() => <p>Harbour master, 63. Loud, and usually early.</p>} /> is the first to say so.
  </p>
)
