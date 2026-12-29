import { useEffect, useState, type ReactNode } from "react"
import { Button, Dialog, ExportRow, Property, Select, Switch } from "../../src/index.ts"

export function ExportDialog({ trigger, length, name = "Two days in the dunes" }: { trigger: ReactNode; length: number; name?: string }) {
  const [open, setOpen] = useState(false)
  const [size, setSize] = useState("1080")
  const [format, setFormat] = useState("mp4")
  const [captions, setCaptions] = useState(true)
  const [progress, setProgress] = useState<number | null>(null)
  const running = progress !== null && progress < 1
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setProgress((now) => (now === null ? null : Math.min(1, now + 0.025))), 120)
    return () => clearInterval(timer)
  }, [running])
  const start = () => setProgress(0)
  return (
    <Dialog
      title="Export"
      trigger={trigger}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setProgress(null)
      }}
      actions={progress === null ? <Button look="main" size="large" onClick={start}>Export video</Button> : progress === 1 ? <Button size="large" onClick={() => setOpen(false)}>Done</Button> : undefined}
    >
      {progress === null ? (
        <div>
          <Property name="Size"><Select label="Size" value={size} onChange={setSize} options={[{ value: "2160", name: "4K" }, { value: "1080", name: "1080p" }, { value: "720", name: "720p" }]} /></Property>
          <Property name="Format"><Select label="Format" value={format} onChange={setFormat} options={[{ value: "mp4", name: "MP4" }, { value: "mov", name: "MOV" }, { value: "gif", name: "GIF" }]} /></Property>
          <Property name="Captions"><Switch label="Captions" on={captions} onChange={setCaptions} /></Property>
          <Property name="Length"><span className="time">{Math.round(length)} s</span></Property>
        </div>
      ) : (
        <ExportRow name={`${name}.${format}`} state={running ? "running" : "done"} progress={progress} onStop={() => setProgress(null)} />
      )}
      {progress === 1 && <p className="small ed-note">Sample: no file was written.</p>}
    </Dialog>
  )
}
