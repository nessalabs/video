import { Scissors } from "lucide-react"
import { useState } from "react"
import { Button, CaptionPicker, Section, Transcript, type Word } from "../../src/index.ts"

type Props = { words: readonly Word[]; playhead: number; look: string; onLook: (id: string) => void; onSeek: (frame: number) => void; onCut: (ids: readonly string[]) => void }

export function CaptionsPanel({ words, playhead, look, onLook, onSeek, onCut }: Props) {
  const [picked, setPicked] = useState<readonly string[]>([])
  const live = words.filter((word) => picked.includes(word.id) && !word.cut)
  return (
    <>
      <Section name="Style">
        <div className="ed-looks"><CaptionPicker value={look} onChange={onLook} words={["the", "sand", "holds"]} picture="footage/dunes.jpg" /></div>
      </Section>
      <Section name="Words">
        <Transcript speech={[{ id: "narration", speaker: "Narration", words }]} playhead={playhead} onSeek={(frame) => frame >= 0 && onSeek(frame)} onCut={(ids) => onCut(ids)} onPick={setPicked} />
      </Section>
      <div className="ed-cut">
        <Button icon={<Scissors aria-hidden />} disabled={!live.length} onClick={() => onCut(live.map(({ id }) => id))}>
          {live.length > 1 ? `Cut ${live.length} words` : live.length ? `Cut “${live[0]!.text.replace(/[,.]$/, "")}”` : "Cut words"}
        </Button>
      </div>
    </>
  )
}
