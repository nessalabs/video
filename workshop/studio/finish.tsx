import { ChevronDown, Sparkles, Square } from "lucide-react"
import { Button, IconButton, Menu } from "../../src/index.ts"
import { isOkay, sceneStage, stageOf, type ShotStage } from "../../src/studio/model/shot-life.ts"
import { editScene, type Scene, type Shot } from "./show.ts"
import { price, type useShow } from "./store.ts"

export const says: Record<ShotStage, string> = { draft: "Draft", okay: "Okay", making: "Making", failed: "Failed", old: "Old video", video: "Video" }
export const sceneSays = (scene: Scene) => {
  const stage = sceneStage(scene.shots.map(({ life }) => life))
  return stage === "okay" && scene.finish === "3d" ? "Done in 3D" : says[stage]
}

const waitingFor = (shots: readonly Shot[]) => shots.filter(({ life }) => !life.job && life.video !== life.revision)

export function Finish({ scene, store }: { scene: Scene; store: ReturnType<typeof useShow> }) {
  const { shots } = scene
  const stage = sceneStage(shots.map(({ life }) => life))
  const making = shots.filter(({ life }) => life.job)
  const need = waitingFor(shots)
  const in3d = scene.finish === "3d"
  const allOkay = shots.every(({ life }) => isOkay(life))
  const finishAs = (finish: "video" | "3d") => store.change("finish", (show) => editScene(show, scene.id, (one) => ({ ...one, finish })))
  const okay = () => store.tell(shots.map(({ id }) => id), { type: "okay" })

  if (making.length) {
    const stopping = making.every(({ life }) => life.job?.state === "stopping")
    return (
      <span className="st-finish">
        <span role="status">{stopping ? "Stopping" : `Making ${making.length} ${making.length === 1 ? "video" : "videos"}`}</span>
        <IconButton name="Stop" disabled={stopping} onClick={() => store.tell(making.map(({ id }) => id), { type: "stop" })}><Square aria-hidden fill="currentColor" stroke="none" /></IconButton>
      </span>
    )
  }
  const done = in3d ? allOkay : !need.length
  const again = need.filter(({ life }) => life.video !== null).length
  const verb = stage === "failed" ? "Try again" : again === need.length ? `Make ${again} again` : allOkay ? "Make the video" : "Okay, make the video"
  return (
    <span className="st-finish">
      {done ? <span role="status">{in3d ? "Done in 3D" : "Video is ready"}</span> : in3d ? (
        <Button look="main" onClick={okay}>Okay, finish in 3D</Button>
      ) : (
        <Button look="main" icon={<Sparkles aria-hidden />} onClick={() => store.make(need.map(({ id }) => id))}>{verb}<span className="st-price">{price(need)}</span></Button>
      )}
      <Menu
        align="end"
        items={[
          { name: "Finish as video", disabled: !in3d, onSelect: () => finishAs("video") },
          { name: "Finish in 3D", disabled: in3d, onSelect: () => finishAs("3d") },
          "divider",
          { name: "Say okay, make it later", disabled: allOkay, onSelect: okay },
          { name: "Take back the okay", disabled: !shots.some(({ life }) => isOkay(life)), onSelect: () => store.tell(shots.map(({ id }) => id), { type: "take-back" }) },
        ]}
      >
        <button type="button" className="cr-button cr-icon-button" data-look="bare" aria-label="Ways to finish"><ChevronDown aria-hidden /></button>
      </Menu>
    </span>
  )
}

export const stageWord = (shot: Shot, scene: Scene) => {
  const stage = stageOf(shot.life)
  return stage === "okay" && scene.finish === "3d" ? "3D" : says[stage]
}
