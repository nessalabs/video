import { Button, Tooltip } from "../../src/index.ts"

export default () => (
  <>
    <Tooltip text="Split at the playhead" keys="S"><Button>Hover me</Button></Tooltip>
    <Tooltip text="The next one opens at once" side="right"><Button>Then me</Button></Tooltip>
  </>
)
