import { useEffect, useState } from "react"
import { PromptBox, Take, type PromptChoice, type TakeProps } from "../../src/index.ts"
import { media, second, speech, type Media } from "./sample.ts"

type Made = { id: string; prompt: string; kind: "shot" | "voice"; model: string; length: number; progress: number; state: TakeProps["state"]; from: Media }

const models = {
  shot: [{ value: "seedance", name: "Seedance" }, { value: "veo", name: "Veo" }, { value: "kling", name: "Kling" }],
  voice: [{ value: "elevenlabs", name: "ElevenLabs" }],
}
const shots = media.filter((item) => item.video)
const voice = media.find((item) => item.id === "narration")!

export function useTakes() {
  const [takes, setTakes] = useState<readonly Made[]>([
    { id: "take-2", prompt: "Wind lifting sand off a ridge at dusk", kind: "shot", model: "Seedance", length: 8, progress: 0.35, state: "making", from: shots[0]! },
    { id: "take-1", prompt: "Slow drift above a sea of cloud", kind: "shot", model: "Veo", length: 8, progress: 1, state: "ready", from: shots[4]! },
    { id: "take-0", prompt: "A crowd at the last town", kind: "shot", model: "Kling", length: 8, progress: 0, state: "failed", from: shots[3]! },
  ])
  const busy = takes.some(({ state }) => state === "making")
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(() => setTakes((now) => now.map((take) => (take.state !== "making" ? take : take.progress >= 0.98 ? { ...take, progress: 1, state: "ready" } : { ...take, progress: Math.min(1, take.progress + 0.02) }))), 200)
    return () => clearInterval(timer)
  }, [busy])
  const toMedia = (take: Made): Media => ({ ...take.from, id: take.id, name: take.prompt, length: take.kind === "voice" ? voice.length : take.length * second })
  return {
    takes,
    media: takes.filter(({ state }) => state === "ready").map(toMedia),
    asMedia: toMedia,
    make: (prompt: string, kind: "shot" | "voice", model: string, length: number) =>
      setTakes((now) => [{ id: `take-${now.length}-${prompt.length}-${Math.round(performance.now())}`, prompt, kind, model, length, progress: 0, state: "making", from: kind === "voice" ? voice : shots[now.length % shots.length]! }, ...now]),
    stop: (id: string) => setTakes((now) => now.filter((take) => take.id !== id)),
    retry: (id: string) => setTakes((now) => now.map((take) => (take.id === id ? { ...take, state: "making", progress: 0 } : take))),
  }
}

export function MakePanel({ takes, onAdd }: { takes: ReturnType<typeof useTakes>; onAdd: (item: Media) => void }) {
  const [prompt, setPrompt] = useState("")
  const [kind, setKind] = useState<"shot" | "voice">("shot")
  const [model, setModel] = useState("seedance")
  const [length, setLength] = useState("8")
  const known = models[kind]
  const choices: PromptChoice[] = [
    { id: "kind", label: "What to make", value: kind, options: [{ value: "shot", name: "Shot" }, { value: "voice", name: "Voice" }] },
    { id: "model", label: "Model", value: model, options: known },
    ...(kind === "shot" ? [{ id: "length", label: "Length", value: length, options: ["4", "6", "8"].map((value) => ({ value, name: `${value} s` })) }] : []),
  ]
  const choose = (id: string, value: string) => {
    if (id === "kind") {
      setKind(value as "shot" | "voice")
      setModel(models[value as "shot" | "voice"][0]!.value)
    }
    if (id === "model") setModel(value)
    if (id === "length") setLength(value)
  }
  return (
    <>
      <PromptBox
        value={prompt}
        onChange={setPrompt}
        placeholder={kind === "shot" ? "Describe a shot" : "Write what the voice says"}
        choices={choices}
        onChoice={choose}
        onMake={() => {
          takes.make(prompt.trim(), kind, known.find(({ value }) => value === model)!.name, Number(length))
          setPrompt("")
        }}
      />
      <div className="ed-takes">
        {takes.takes.map((take) => (
          <Take
            key={take.id}
            name={take.prompt}
            detail={take.kind === "voice" ? `${take.model}, ${Math.round(speech.length / second)} s` : `${take.model}, ${take.length} s`}
            state={take.state}
            elapsed={`0:${String(Math.floor(take.progress * 10)).padStart(2, "0")}`}
            problem="The model stopped early."
            poster={take.kind === "shot" ? take.from.poster : undefined}
            peaks={take.from.peaks}
            onAdd={() => onAdd(takes.asMedia(take))}
            onStop={() => takes.stop(take.id)}
            onRetry={() => takes.retry(take.id)}
          />
        ))}
      </div>
      <p className="ed-note small">Sample: takes reuse the project’s own footage. No model is called.</p>
    </>
  )
}
