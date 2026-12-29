import { Download } from "lucide-react"
import { Button } from "../../src/index.ts"

export default () => (
  <>
    <Button look="main">Export</Button>
    <Button>Add to timeline</Button>
    <Button look="bare">Cancel</Button>
    <Button icon={<Download aria-hidden />}>Download</Button>
    <Button disabled>Split</Button>
    <Button look="main" size="large">Export video</Button>
  </>
)
