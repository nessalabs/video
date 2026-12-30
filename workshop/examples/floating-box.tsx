import { useState } from "react"
import { FloatingBox, MentionBox } from "../../src/index.ts"

export default () => {
  const [tucked, setTucked] = useState(false)
  const [text, setText] = useState("")
  return (
    <FloatingBox name="What happens next" tucked={tucked} onTuck={setTucked}>
      <MentionBox label="What happens next" placeholder="What happens next" value={text} onChange={setText} onSend={() => setText("")} people={[]} />
    </FloatingBox>
  )
}
