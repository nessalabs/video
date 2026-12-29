import assert from "node:assert/strict"
import { test } from "node:test"
import { drafted, isOkay, sceneStage, stageOf, step, type ShotEvent, type ShotLife } from "./shot-life.ts"

const jobs = ["a", "b"]
const answers = ["waiting", "running", "stopping", "done", "cancelled", "refused", "failed", "outcome_unknown"] as const
const events: ShotEvent[] = [
  { type: "changed" },
  { type: "asset-changed" },
  { type: "okay" },
  { type: "take-back" },
  { type: "stop" },
  ...jobs.map((job): ShotEvent => ({ type: "make", job })),
  ...jobs.flatMap((job) => answers.map((state): ShotEvent => ({ type: "reported", job, state }))),
]

function broken(before: ShotLife, event: ShotEvent, after: ShotLife): string | null {
  if (after.revision < before.revision) return "the revision never goes back"
  if (after.job && !before.job && !isOkay(before)) return "nothing is made without an okay"
  if (after.job && before.job && after.job.id !== before.job.id) return "one job at a time"
  if (after.job && after.job.revision > after.revision) return "a job is for a picture that existed"
  if (after.video !== null && after.video > after.revision) return "a video is of a picture that existed"
  if (after.video !== before.video && after.video !== before.job?.revision) return "a video is of the picture its job was given"
  if (event.type === "reported" && event.job !== before.job?.id && after !== before) return "a job that is over changes nothing"
  if (event.type === "changed" && (isOkay(after) || stageOf(after) === "video")) return "a changed shot needs a new okay"
  if (event.type === "asset-changed" && isOkay(before) !== isOkay(after)) return "a changed asset keeps the okay"
  if ((event.type === "changed" || event.type === "asset-changed") && (after.video !== before.video || after.job !== before.job)) return "a change never loses paid work"
  if (before.job?.state === "stopping" && after.job && after.job.state !== "stopping") return "a stop is never undone"
  if (event.type === "make" && stageOf(before) === "video" && after !== before) return "a finished video is not paid for twice"
  if (stageOf(after) === "video" && after.video !== after.revision) return "a video shown as current is current"
  if (before.job && !after.job && event.type !== "reported") return "only the service ends a job"
  return null
}

function explore(run: typeof step, depth = 4): { states: number; problem: string | null } {
  const seen = new Set([JSON.stringify(drafted)])
  let edge = [drafted]
  while (edge.length) {
    const next: ShotLife[] = []
    for (const life of edge)
      for (const event of events) {
        const after = run(life, event)
        const problem = broken(life, event, after)
        if (problem) return { states: seen.size, problem }
        if (after.revision > depth || seen.has(JSON.stringify(after))) continue
        seen.add(JSON.stringify(after))
        next.push(after)
      }
    edge = next
  }
  return { states: seen.size, problem: null }
}

test("every state of a shot keeps the rules", () => {
  const { states, problem } = explore(step)
  assert.equal(problem, null)
  assert(states > 500, `${states} states`)
})

const faults: [string, typeof step][] = [
  ["nothing is made without an okay", (life, event) => (event.type === "make" && !life.job ? { ...life, job: { id: event.job, revision: life.revision, state: "waiting" } } : step(life, event))],
  ["a job that is over changes nothing", (life, event) => (event.type === "reported" && event.state === "done" && !life.job ? { ...life, failure: { revision: life.revision, reason: "failed" } } : step(life, event))],
  ["a video is of the picture its job was given", (life, event) => (event.type === "reported" && event.state === "done" && life.job?.id === event.job ? { ...life, job: null, video: life.revision } : step(life, event))],
  ["a changed shot needs a new okay", (life, event) => (event.type === "changed" ? { ...life, revision: life.revision + 1, okay: life.revision + 1 } : step(life, event))],
  ["a changed asset keeps the okay", (life, event) => (event.type === "asset-changed" ? step(life, { type: "changed" }) : step(life, event))],
  ["a change never loses paid work", (life, event) => (event.type === "changed" ? { ...step(life, event), job: null } : step(life, event))],
  ["a stop is never undone", (life, event) => (event.type === "reported" && event.state === "running" && life.job?.id === event.job ? { ...life, job: { ...life.job, state: "running" } } : step(life, event))],
]
for (const [rule, run] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore(run).problem, rule))

test("a change while a video is made leaves that video marked as old", () => {
  const life = ([{ type: "okay" }, { type: "make", job: "a" }, { type: "asset-changed" }, { type: "reported", job: "a", state: "done" }] as ShotEvent[]).reduce(step, drafted)
  assert.equal(stageOf(life), "old")
  assert.equal(stageOf(step(step(life, { type: "make", job: "b" }), { type: "reported", job: "b", state: "done" })), "video")
})

test("a scene is only as far as its least finished shot", () => {
  const okay = step(drafted, { type: "okay" })
  const making = step(okay, { type: "make", job: "a" })
  const video = step(making, { type: "reported", job: "a", state: "done" })
  assert.equal(sceneStage([video, video]), "video")
  assert.equal(sceneStage([video, drafted]), "draft")
  assert.equal(sceneStage([okay, video]), "okay")
  assert.equal(sceneStage([making, drafted]), "making")
  assert.equal(sceneStage([]), "draft")
})
