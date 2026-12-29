import type { Sample } from "../../src/studio/model/camera-recording.ts"

export type Hair = "cropped" | "short" | "bob" | "long" | "tied" | "bun"
export type Top = "jumper" | "shirt" | "coat" | "raincoat"
export type Extra = "glasses" | "broken glasses" | "cap" | "scarf" | "hood up"

export type Wear = { top: Top; topColour: string; legsColour: string; shoesColour: string; extras: readonly Extra[]; scarfColour: string }
export type Look = { height: number; build: number; skin: string; hair: Hair; hairColour: string; beard: number; wear: Wear }

export type Pose = "stand" | "arms crossed" | "hands in pockets" | "lean" | "sit" | "point" | "hold up" | "radio" | "walk" | "look away" | "head in hands"
export type Mood = "calm" | "warm" | "worried" | "angry" | "sad" | "surprised" | "tired"

export type Standing = { who: string; x: number; z: number; turn: number; pose: Pose; mood: Mood; wear?: Partial<Wear>; facing?: string | null; holds?: "lantern" | "notebook" | "mug" | null }

export type Move = "still" | "push in" | "pull out" | "drift left" | "drift right" | "rise" | "recorded"
export type Camera = { angle: number; tilt: number; distance: number; zoom: number; on: string | null; move: Move; samples?: readonly Sample[] }

export type SetName = "kitchen" | "pier" | "radio room" | "boat" | "studio"
export type Hour = "night" | "dawn" | "day" | "dusk"
export type Style = "film" | "drawn" | "soft" | "mono"
export type Grade = { warmth: number; contrast: number; style: Style }

export type Parts = Readonly<Record<string, string>>

export type Picture = {
  set: SetName
  hour: Hour
  people: readonly Standing[]
  camera: Camera
  grade: Grade
}

export type World = { looks: Readonly<Record<string, Look>>; parts: Parts }
