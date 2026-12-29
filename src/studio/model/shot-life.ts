export type JobState = "waiting" | "running" | "stopping"
export type Failure = "refused" | "failed" | "outcome_unknown"

export type ShotLife = {
  readonly revision: number
  readonly okay: number | null
  readonly job: { readonly id: string; readonly revision: number; readonly state: JobState } | null
  readonly video: number | null
  readonly failure: { readonly revision: number; readonly reason: Failure } | null
}

export type ShotEvent =
  | { type: "changed" }
  | { type: "asset-changed" }
  | { type: "okay" }
  | { type: "take-back" }
  | { type: "make"; job: string }
  | { type: "stop" }
  | { type: "reported"; job: string; state: JobState | "done" | "cancelled" | Failure }

export type ShotStage = "draft" | "okay" | "making" | "failed" | "old" | "video"

export const drafted: ShotLife = { revision: 0, okay: null, job: null, video: null, failure: null }

export const isOkay = (life: ShotLife) => life.okay === life.revision

export function step(life: ShotLife, event: ShotEvent): ShotLife {
  switch (event.type) {
    case "changed":
      return { ...life, revision: life.revision + 1, okay: null }
    case "asset-changed":
      return { ...life, revision: life.revision + 1, okay: isOkay(life) ? life.revision + 1 : null }
    case "okay":
      return isOkay(life) ? life : { ...life, okay: life.revision }
    case "take-back":
      return life.okay === null || life.job ? life : { ...life, okay: null }
    case "make":
      if (!isOkay(life) || life.job || life.video === life.revision) return life
      return { ...life, failure: null, job: { id: event.job, revision: life.revision, state: "waiting" } }
    case "stop":
      return life.job && life.job.state !== "stopping" ? { ...life, job: { ...life.job, state: "stopping" } } : life
    case "reported":
      return reported(life, event)
  }
}

function reported(life: ShotLife, { job, state }: Extract<ShotEvent, { type: "reported" }>): ShotLife {
  if (life.job?.id !== job) return life
  const { revision } = life.job
  switch (state) {
    case "waiting":
    case "running":
    case "stopping":
      return life.job.state === "stopping" || life.job.state === state ? life : { ...life, job: { ...life.job, state } }
    case "done":
      return { ...life, job: null, video: revision, failure: null }
    case "cancelled":
      return { ...life, job: null }
    default:
      return { ...life, job: null, failure: { revision, reason: state } }
  }
}

export function stageOf(life: ShotLife): ShotStage {
  if (life.job) return "making"
  if (life.video === life.revision) return "video"
  if (life.failure?.revision === life.revision) return "failed"
  if (life.video !== null) return "old"
  return isOkay(life) ? "okay" : "draft"
}

const order: readonly ShotStage[] = ["making", "failed", "draft", "old", "okay", "video"]

export function sceneStage(shots: readonly ShotLife[]): ShotStage {
  const stages = shots.map(stageOf)
  return order.find((stage) => stages.includes(stage)) ?? "draft"
}
