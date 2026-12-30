import { ExportRow } from "../../src/index.ts"

export default () => (
  <div>
    <ExportRow name="Two days in the dunes.mp4" state="running" progress={0.64} left="20 s left" onStop={() => {}} />
    <ExportRow name="Teaser.mp4" state="done" onShow={() => {}} />
    <ExportRow name="Square cut.mov" state="failed" problem="The disk is full." onRetry={() => {}} />
  </div>
)
