import type { PageAsk } from "../../src/studio/model/script-page.ts"
import { drafted, step as live, type ShotLife } from "../../src/studio/model/shot-life.ts"
import type { Seasons } from "../../src/studio/model/places.ts"
import type { Rate } from "../../src/timeline/model/time.ts"
import type { Camera, Grade, Hour, Look, Mood, Picture, Pose, SetName, Standing, Wear, World } from "../stage/types.ts"

export const rate: Rate = { num: 24, den: 1 }
export const second = 24

export type CutKind = "cut" | "dissolve" | "dip to black" | "wipe"
export type Cut = { kind: CutKind; length: number }
export type Line = { who: string; text: string; at: number }
export type Shot = { id: string; what: string; length: number; picture: Picture; line: Line | null; life: ShotLife; cut: Cut }
export type SoundName = "waves" | "foghorn" | "kettle" | "static" | "bell" | "engine" | "creak" | "strings" | "piano" | "drone" | "rain" | "wind" | "gulls" | "thunder" | "steps" | "door" | "clock" | "fire" | "heart" | "crowd"
export type Cue = { id: string; name: string; sound: SoundName; version: number; at: number; length: number; volume: number; fade: number }
export type Scene = { id: string; name: string; what: string; budget: number; shots: readonly Shot[]; effects: readonly Cue[]; notes: readonly string[]; finish?: "video" | "3d" }
export type Episode = { id: string; title: string; theme: string; goal: string; happens: readonly string[]; tension: readonly number[]; scenes: readonly Scene[]; music: readonly Cue[]; cuts?: readonly string[]; asks?: readonly PageAsk[] }
export type Season = { id: string; name: string; theme: string; story: string; episodes: readonly Episode[]; cuts?: readonly string[]; shelf?: readonly Episode[]; asks?: readonly PageAsk[] }
export type Trait = { name: string; amount: number; by: "Agent" | "You" }
export type Beat = { episode: string; text: string }
export type Outfit = { id: string; name: string; from: string; wear: Partial<Wear> }
export type Character = {
  id: string
  name: string
  role: "Main" | "Side"
  what: string
  wants: string
  past: string
  grows: string
  storyline: string
  storylineFix: string | null
  traits: readonly Trait[]
  beats: readonly Beat[]
  outfits: readonly Outfit[]
}
export type Part = { key: string; name: string; value: string }
export type Version = { id: string; name: string; when: string; parts: Readonly<Record<string, string>> }
export type AssetKind = "Place" | "Prop" | "Sound"
export type Asset = { id: string; name: string; kind: AssetKind; what: string; sets: readonly SetName[]; draws: SetName | "kettle" | "boat hull" | "lighthouse" | "lantern" | null; parts: readonly Part[]; versions: readonly Version[]; sound?: SoundName }
export type Item = { id: string; text: string; kind: string; filed: string | null; to: { kind: "character" | "asset" | "script" | "season"; open: string } | null; when: string }
export type Did = { id: string; text: string; when: string; go: { episode?: string; scene?: string; shot?: string; character?: string; asset?: string } }
export type Show = {
  revision: number
  name: string
  look: Readonly<Record<string, Look>>
  parts: Readonly<Record<string, string>>
  seasons: readonly Season[]
  characters: readonly Character[]
  assets: readonly Asset[]
  inbox: readonly Item[]
  did: readonly Did[]
}

const dark = { legsColour: "#2b323c", shoesColour: "#2a211b", scarfColour: "#a9682f" }
const looks: Record<string, Look> = {
  mara: { height: 1.7, build: 0.94, skin: "#c89478", hair: "bob", hairColour: "#241a17", beard: 0, wear: { ...dark, top: "jumper", topColour: "#33566b", extras: [] } },
  idris: { height: 1.83, build: 1.05, skin: "#80563f", hair: "cropped", hairColour: "#191412", beard: 0.65, wear: { ...dark, top: "shirt", topColour: "#77794f", extras: ["glasses"] } },
  june: { height: 1.62, build: 0.86, skin: "#e2b39a", hair: "tied", hairColour: "#7a3b22", beard: 0, wear: { ...dark, top: "raincoat", topColour: "#d6a022", extras: [] } },
  bram: { height: 1.76, build: 1.16, skin: "#d1a083", hair: "short", hairColour: "#b9b4aa", beard: 1, wear: { ...dark, top: "coat", topColour: "#28323d", extras: ["cap", "scarf"] } },
  noor: { height: 1.73, build: 0.92, skin: "#a8734f", hair: "bun", hairColour: "#1d1613", beard: 0, wear: { ...dark, top: "coat", topColour: "#6e3f3a", extras: ["scarf"], scarfColour: "#c9bda6" } },
}

const film: Grade = { warmth: 0, contrast: 0, style: "film" }
const from = (angle: number, tilt: number, distance: number, zoom: number, on: string | null, move: Camera["move"] = "still"): Camera => ({ angle, tilt, distance, zoom, on, move })
const at = (who: string, x: number, z: number, turn: number, pose: Pose, mood: Mood, facing: string | null = null, more: Partial<Standing> = {}): Standing => ({ who, x, z, turn, pose, mood, facing, ...more })

const okay = live(drafted, { type: "okay" })
const video = live(live(okay, { type: "make", job: "earlier" }), { type: "reported", job: "earlier", state: "done" })
const straight: Cut = { kind: "cut", length: 0 }

let made = 0
export const newId = (name: string) => `${name}-${(made += 1)}`

type Setting = { set: SetName; hour: Hour; grade?: Grade }
const shot = (setting: Setting, what: string, seconds: number, camera: Camera, people: readonly Standing[], line: [string, string] | null, more: Partial<Shot> = {}): Shot => ({
  id: newId("shot"),
  what,
  length: Math.round(seconds * second),
  picture: { set: setting.set, hour: setting.hour, grade: setting.grade ?? film, camera, people },
  line: line && { who: line[0], text: line[1], at: 10 },
  life: drafted,
  cut: straight,
  ...more,
})
const cue = (name: string, sound: SoundName, start: number, seconds: number, volume = 0, version = 1): Cue => ({ id: newId("cue"), name, sound, version, at: Math.round(start * second), length: Math.round(seconds * second), volume, fade: 0.5 })

const kitchen: Setting = { set: "kitchen", hour: "night" }
const pier: Setting = { set: "pier", hour: "night" }
const radio: Setting = { set: "radio room", hour: "dusk" }
const boat: Setting = { set: "boat", hour: "dawn" }

const table = [at("mara", -0.86, -0.05, 78, "sit", "worried", "idris"), at("idris", 0.78, -1.02, -30, "arms crossed", "calm", "mara")]
const dock = [at("bram", -0.62, 0.2, 48, "hold up", "angry", "june", { holds: "lantern" }), at("june", 0.62, 0.42, -58, "stand", "worried", "bram")]
const desk = at("idris", -0.05, -0.2, 180, "sit", "worried")
const deck = [at("mara", -0.55, 0.7, 24, "hands in pockets", "calm", "june"), at("june", 0.45, 0.35, -20, "stand", "sad", "mara")]

const wrongLight: Episode = {
  id: "e3",
  title: "The wrong light",
  theme: "Who do you believe when everyone saw it?",
  goal: "Mara stops defending her father and starts looking for what happened.",
  happens: ["Idris admits the logbook is missing a page.", "Bram blames June in front of the whole pier.", "Noor offers money for silence.", "Mara takes the boat out and sees the light move."],
  tension: [0.35, 0.82, 0.55, 0.95],
  scenes: [
    {
      id: "e3s1", name: "Boathouse kitchen", what: "Before dawn. The kettle has gone cold. Mara has the chart open; Idris will not sit down.", budget: 14 * second, notes: [],
      shots: [
        shot(kitchen, "Both of them, the table between", 4, from(-14, 6, 4.4, 32, null, "push in"), table, ["mara", "You wrote it down. You always write it down."], { life: video }),
        shot(kitchen, "Idris, against the window", 3.5, from(-34, 1, 1.75, 52, "idris"), table, ["idris", "That page isn’t in the book any more."], { life: video }),
        shot(kitchen, "Mara takes it in", 3, from(38, 0, 1.6, 55, "mara", "push in"), table, null, { life: video }),
      ],
      effects: [cue("Kettle ticking", "kettle", 0.4, 6.5, -8), cue("Waves outside", "waves", 0, 10.5, -14)],
    },
    {
      id: "e3s2", name: "The pier", what: "The boats are in. Bram holds a lantern up to June’s face so that everyone can see her.", budget: 16 * second, notes: ["Keep @june smaller than @bram in every frame."],
      shots: [
        shot(pier, "The pier, the lighthouse behind", 3.5, from(16, 3, 6.4, 35, null, "drift left"), dock, ["bram", "Tell them where you were."], { life: okay, cut: { kind: "dip to black", length: 16 } }),
        shot(pier, "June, not looking at the lantern", 2.5, from(26, -2, 1.55, 60, "june"), dock, ["june", "I was asleep."]),
        shot(pier, "Bram over her shoulder", 3, from(74, 2, 2.1, 50, "bram"), dock, ["bram", "The light was green. Green, girl."]),
        shot(pier, "Mara walks in", 4, from(-12, 4, 4.6, 38, "mara", "pull out"), [...dock, at("mara", 0.1, -3.4, 0, "walk", "angry", null, { wear: { top: "coat", topColour: "#37474a" } })], ["mara", "Then ask me instead."]),
      ],
      effects: [cue("Waves", "waves", 0, 13, -10), cue("Foghorn", "foghorn", 2.6, 3.2, -6), cue("Rope creak", "creak", 7, 2.5, -9)],
    },
    {
      id: "e3s3", name: "Radio room", what: "Dusk. Noor is polite. Idris keeps his back to her as long as he can.", budget: 12 * second, notes: [],
      shots: [
        shot(radio, "Idris at the set", 3, from(28, 5, 3.1, 38, "idris", "push in"), [desk], null),
        shot(radio, "Noor at the door", 3, from(8, 1, 1.9, 50, "noor"), [desk, at("noor", 0.75, 0.3, 200, "hands in pockets", "warm", "camera")], ["noor", "We can close the claim this week."]),
        shot(radio, "Idris answers the radio instead", 3.5, from(152, 2, 1.7, 52, "idris"), [{ ...desk, pose: "radio" }, at("noor", 0.9, 0.7, 210, "arms crossed", "calm", "idris")], ["idris", "Harbour, go ahead."]),
      ],
      effects: [cue("Radio static", "static", 0, 6, -12), cue("Radio call", "bell", 6.1, 1.2, -8)],
    },
    {
      id: "e3s4", name: "On the water", what: "First sun. Nobody has said sorry. Then the light moves.", budget: 12 * second, notes: [],
      shots: [
        shot(boat, "The two of them, sea all round", 4, from(24, 4, 5.4, 35, null, "drift right"), deck, null, { cut: { kind: "dissolve", length: 20 } }),
        shot(boat, "June says it", 3, from(6, 0, 1.6, 55, "june"), deck, ["june", "I did see it. It moved."]),
        shot(boat, "Mara turns to look", 3.5, from(-22, 2, 1.8, 50, "mara", "push in"), [{ ...deck[0]!, pose: "look away", mood: "surprised" }, deck[1]!], null),
      ],
      effects: [cue("Engine", "engine", 0, 6, -12), cue("Waves", "waves", 0, 10.5, -10)],
    },
  ],
  music: [cue("Low strings", "strings", 6, 18, -12), cue("Piano, sparse", "piano", 31, 10, -10)],
}

const homecoming: Episode = {
  id: "e1", title: "Slack water", theme: "Coming back is not the same as being home.", goal: "Get Mara off the bus and into her father’s debt.",
  happens: ["Mara arrives for the funeral.", "The light goes out."], tension: [0.2, 0.7],
  scenes: [
    { id: "e1s1", name: "The pier", what: "Day. Mara with one bag. Bram pretends not to know her.", budget: 9 * second, notes: [], effects: [cue("Waves", "waves", 0, 7, -10)], shots: [
      shot({ set: "pier", hour: "day" }, "Mara on the pier", 3.5, from(-20, 3, 5, 35, "mara", "push in"), [at("mara", 0, -0.6, 12, "walk", "tired", null, { wear: { top: "coat", topColour: "#37474a" } })], null, { life: video }),
      shot({ set: "pier", hour: "day" }, "Bram looks up", 3, from(24, 0, 1.8, 52, "bram"), [at("bram", 0.2, 0.2, 10, "hands in pockets", "calm", "camera")], ["bram", "Boat’s been sold."], { life: video }),
    ] },
    { id: "e1s2", name: "Boathouse kitchen", what: "Night. June has laid a place for him out of habit.", budget: 8 * second, notes: [], effects: [cue("Kettle", "kettle", 0, 5, -8)], shots: [
      shot(kitchen, "June at the counter", 3, from(-6, 4, 3.6, 38, "june"), [at("june", -0.3, -1.05, 160, "lean", "sad", null, { wear: { top: "jumper", topColour: "#8c5a4a" } })], null, { life: video }),
      shot(kitchen, "Mara sits in his chair", 3, from(34, 1, 1.8, 50, "mara"), [at("mara", -0.86, -0.05, 78, "sit", "sad")], ["mara", "Who’s keeping the light?"], { life: video }),
    ] },
  ],
  music: [cue("Low strings", "strings", 2, 9, -12)],
}

const logbook: Episode = {
  id: "e2", title: "The logbook", theme: "A record is only as honest as the hand.", goal: "Make Idris the one person Mara trusts.",
  happens: ["Mara finds the logbook.", "Idris lies to protect June."], tension: [0.4, 0.6],
  scenes: [
    { id: "e2s1", name: "Radio room", what: "Night. The logbook, and the first lie.", budget: 9 * second, notes: [], effects: [cue("Radio static", "static", 0, 6, -12)], shots: [
      shot({ set: "radio room", hour: "night" }, "Mara with the logbook", 3, from(18, 3, 2.6, 42, "mara"), [at("mara", 0.55, -0.1, 20, "stand", "calm", null, { holds: "notebook" })], null, { life: okay }),
      shot({ set: "radio room", hour: "night" }, "Idris reads it upside down", 3.5, from(-20, 1, 1.8, 52, "idris"), [at("mara", 0.75, 0.1, -50, "stand", "calm", "idris"), at("idris", -0.4, 0, 30, "arms crossed", "worried", "mara")], ["idris", "Nothing on the third. Quiet night."], { life: okay }),
    ] },
    { id: "e2s2", name: "On the water", what: "Dusk. June will not look at the lighthouse.", budget: 7 * second, notes: [], effects: [cue("Engine", "engine", 0, 6, -12)], shots: [
      shot({ set: "boat", hour: "dusk" }, "June at the rail", 3.5, from(-26, 3, 3.2, 40, "june", "drift right"), [at("june", -0.7, 0.9, -20, "look away", "worried")], null, { life: okay }),
      shot({ set: "boat", hour: "dusk" }, "Mara watches her", 2.5, from(20, 0, 1.7, 52, "mara"), [at("mara", 0.4, 0.4, -40, "arms crossed", "calm", "june"), at("june", -0.7, 0.9, -20, "look away", "worried", null, { wear: { top: "jumper", topColour: "#8c5a4a" } })], ["mara", "You used to love it out here."], { life: okay }),
    ] },
  ],
  music: [],
}

const outline = (id: string, title: string, theme: string, goal: string, happens: string[]): Episode => ({ id, title, theme, goal, happens, tension: [], scenes: [], music: [] })

const first: Season = {
  id: "s1", name: "Season 1", theme: "The truth about one night, told by people who each saw half of it.",
  story: "A pilot boat runs aground because the harbour light showed the wrong colour. The keeper is dead. His two daughters inherit the blame.",
  episodes: [
    homecoming, logbook, wrongLight,
    outline("e4", "Salvage", "What you pull up is never clean.", "Find the lamp glass on the sea floor.", ["Mara dives the wreck.", "Noor’s offer doubles."]),
    outline("e5", "Bram’s version", "Even a liar is right about something.", "Turn the villain into a witness.", ["Bram tells it his way."]),
    outline("e6", "Green", "Forgiving is a kind of work.", "June says it out loud, to everyone.", ["The hearing.", "The light is lit again."]),
  ],
}
const later: Season = {
  id: "s2", name: "Season 2", theme: "What a town owes the people it wronged.", story: "A year on. The claim is reopened, and Noor comes back without her employer.",
  episodes: [outline("e7", "The claim", "Money remembers.", "Bring Noor back on the other side.", ["Noor returns."]), outline("e8", "Second boat", "Trying again is not the same as hoping.", "Mara buys a boat she cannot afford.", ["The auction."])],
}

const change = (id: string, name: string, episode: string, wear: Partial<Wear>): Outfit => ({ id, name, from: episode, wear })

export const startShow: Show = {
  revision: 0,
  name: "Slack Tide",
  look: looks,
  parts: { "kitchen.walls": "#5f7370", "kettle.colour": "#a83a2c", "lamp.shade": "#20342f", "lamp.light": "#ffc27a", "boat.hull": "#2d5560", "lighthouse.light": "#d9f0c2", "radio.walls": "#4a3f38", "radio.case": "#4c5a54" },
  seasons: [first, later],
  characters: [
    { id: "mara", name: "Mara Voss", role: "Main", what: "Salvage diver, 34. Left at nineteen and never said why.", wants: "To be done with this town by the end of the month.", past: "Her father taught her to read the water, then stopped speaking to her when she sold her share of the boat.", grows: "Learns that leaving was not the brave part.", storyline: "On track", storylineFix: null,
      traits: [{ name: "Answers a question with a job to do", amount: 80, by: "Agent" }, { name: "Never sits with her back to a door", amount: 55, by: "Agent" }, { name: "Laughs when she is cornered", amount: 25, by: "You" }],
      beats: [{ episode: "e1", text: "Wants to sign the papers and go." }, { episode: "e2", text: "Trusts Idris, for one evening." }, { episode: "e3", text: "Stops defending her father." }, { episode: "e6", text: "Stays without being asked." }],
      outfits: [change("mara-1", "Blue jumper", "e1", {}), change("mara-2", "Grey coat", "e1", { top: "coat", topColour: "#37474a" }), change("mara-3", "Her father’s raincoat", "e4", { top: "raincoat", topColour: "#b5502c" })] },
    { id: "idris", name: "Idris Kole", role: "Main", what: "Runs the harbour radio, 41. Writes everything down.", wants: "To keep June out of it.", past: "Was on the radio the night the boat hit. Heard June’s voice on the open channel.", grows: "Gives up being the reliable one.", storyline: "Nothing between episodes 3 and 6", storylineFix: "e5",
      traits: [{ name: "Tidies when he lies", amount: 70, by: "Agent" }, { name: "Speaks to radios more gently than to people", amount: 60, by: "Agent" }],
      beats: [{ episode: "e1", text: "Offers Mara tea and no answers." }, { episode: "e2", text: "Lies about the third." }, { episode: "e3", text: "Admits the page is gone." }, { episode: "e6", text: "Reads the page aloud." }],
      outfits: [change("idris-1", "Green shirt", "e1", {}), change("idris-2", "Broken glasses", "e4", { extras: ["broken glasses"] })] },
    { id: "june", name: "June Voss", role: "Main", what: "Mara’s sister, 17. Was in the lighthouse that night.", wants: "Someone to ask her directly.", past: "Kept the light on her own for the last year, while their father drank.", grows: "Stops waiting to be asked.", storyline: "On track", storylineFix: null,
      traits: [{ name: "Goes quiet instead of lying", amount: 85, by: "Agent" }, { name: "Checks the lighthouse without noticing", amount: 65, by: "Agent" }],
      beats: [{ episode: "e1", text: "Lays a place for him." }, { episode: "e2", text: "Will not look at the light." }, { episode: "e3", text: "Tells Mara it moved." }, { episode: "e6", text: "Tells everyone." }],
      outfits: [change("june-1", "Yellow raincoat", "e2", {}), change("june-2", "Red jumper", "e1", { top: "jumper", topColour: "#8c5a4a" })] },
    { id: "bram", name: "Bram Teller", role: "Side", what: "Harbour master, 63. Loud, and usually early.", wants: "It to be a child’s fault, and not his.", past: "Signed off the lamp repair without going up to look.", grows: "Says so.", storyline: "On track", storylineFix: null,
      traits: [{ name: "Holds things up to people’s faces", amount: 75, by: "Agent" }],
      beats: [{ episode: "e1", text: "Pretends not to know Mara." }, { episode: "e3", text: "Blames June in public." }, { episode: "e5", text: "Tells it his way." }],
      outfits: [change("bram-1", "Harbour coat", "e1", {})] },
    { id: "noor", name: "Noor Hadley", role: "Side", what: "Works for the insurer, 38. Kind in a way that costs you.", wants: "The claim closed.", past: "Grew up in a town like this one.", grows: "Changes sides, a season late.", storyline: "Enters late", storylineFix: "e2",
      traits: [{ name: "Smiles before the bad news", amount: 90, by: "Agent" }],
      beats: [{ episode: "e3", text: "Offers money for silence." }, { episode: "e4", text: "Doubles it." }, { episode: "e7", text: "Comes back alone." }],
      outfits: [change("noor-1", "Red coat", "e3", {})] },
  ],
  assets: [
    { id: "a-kitchen", name: "Boathouse kitchen", kind: "Place", what: "Green boards, one good lamp, a window on the water.", sets: ["kitchen"], draws: "kitchen", parts: [{ key: "kitchen.walls", name: "Walls", value: "#5f7370" }, { key: "lamp.shade", name: "Lamp shade", value: "#20342f" }, { key: "lamp.light", name: "Lamp light", value: "#ffc27a" }], versions: [{ id: "v1", name: "First drawing", when: "25 Dec", parts: { "kitchen.walls": "#8a8f86", "lamp.shade": "#5a2420", "lamp.light": "#ffd9a0" } }] },
    { id: "a-kettle", name: "Red kettle", kind: "Prop", what: "His kettle. Nobody has moved it.", sets: ["kitchen"], draws: "kettle", parts: [{ key: "kettle.colour", name: "Enamel", value: "#a83a2c" }], versions: [{ id: "v1", name: "Blue enamel", when: "25 Dec", parts: { "kettle.colour": "#2f5d7a" } }] },
    { id: "a-pier", name: "The pier", kind: "Place", what: "Long, wet and always overheard.", sets: ["pier"], draws: "pier", parts: [{ key: "lamp.light", name: "Lamp light", value: "#ffc27a" }], versions: [] },
    { id: "a-light", name: "Lighthouse", kind: "Prop", what: "Seen from everywhere. Green when it should be white.", sets: ["pier", "boat"], draws: "lighthouse", parts: [{ key: "lighthouse.light", name: "Light", value: "#d9f0c2" }], versions: [{ id: "v1", name: "White light", when: "25 Dec", parts: { "lighthouse.light": "#fff1cf" } }, { id: "v2", name: "Stronger green", when: "26 Dec", parts: { "lighthouse.light": "#8fe08a" } }] },
    { id: "a-radio", name: "Radio room", kind: "Place", what: "Warm, brown, humming.", sets: ["radio room"], draws: "radio room", parts: [{ key: "radio.walls", name: "Walls", value: "#4a3f38" }, { key: "radio.case", name: "Radio case", value: "#4c5a54" }], versions: [] },
    { id: "a-boat", name: "Voss’s boat", kind: "Prop", what: "Sold, but still tied up here.", sets: ["pier", "boat"], draws: "boat hull", parts: [{ key: "boat.hull", name: "Hull", value: "#2d5560" }], versions: [] },
    { id: "a-foghorn", name: "Foghorn", kind: "Sound", what: "Two notes, the second one flat.", sets: ["pier"], draws: null, parts: [], versions: [], sound: "foghorn" },
  ],
  inbox: [
    { id: "i1", text: "June should be scared of the lantern, not of Bram", kind: "Note", filed: "Scene 2, The pier", to: { kind: "script", open: "e3s2" }, when: "9 min" },
    { id: "i2", text: "foghorn_two_notes.wav", kind: "Sound", filed: "Foghorn", to: { kind: "asset", open: "a-foghorn" }, when: "1 h" },
    { id: "i3", text: "What if Idris breaks his glasses when he finds the page?", kind: "Story idea", filed: "Idris Kole, Looks", to: { kind: "character", open: "idris" }, when: "3 h" },
    { id: "i4", text: "Grandad’s kettle, photo", kind: "Picture", filed: "Red kettle", to: { kind: "asset", open: "a-kettle" }, when: "Yesterday" },
  ],
  did: [
    { id: "d1", text: "Drafted scene 4, On the water", when: "20 min", go: { episode: "e3", scene: "e3s4" } },
    { id: "d2", text: "Moved Bram’s lantern closer in 2B", when: "31 min", go: { episode: "e3", scene: "e3s2", shot: "1" } },
    { id: "d3", text: "Wrote what Idris wants", when: "1 h", go: { character: "idris" } },
    { id: "d4", text: "Changed the lighthouse to a paler green", when: "Yesterday", go: { asset: "a-light" } },
  ],
}

export const seasonsOf = (show: Show): Seasons => show.seasons.map(({ id, episodes }) => ({ id, episodes: episodes.map((one) => one.id) }))
export const episodesOf = (show: Show) => show.seasons.flatMap(({ episodes }) => episodes)
export const episodeOf = (show: Show, id: string | null) => episodesOf(show).find((one) => one.id === id)
export const seasonOf = (show: Show, id: string | null) => show.seasons.find((one) => one.id === id)
export const numberOf = (show: Show, id: string) => (show.seasons.find(({ episodes }) => episodes.some((one) => one.id === id))?.episodes.findIndex((one) => one.id === id) ?? 0) + 1
export const characterOf = (show: Show, id: string | null) => show.characters.find((one) => one.id === id)
export const assetOf = (show: Show, id: string | null) => show.assets.find((one) => one.id === id)
export const firstName = (character: Character) => character.name.split(" ")[0]!
export const worldOf = (show: Show): World => ({ looks: show.look, parts: show.parts })
export const lengthOf = (shots: readonly Shot[]) => shots.reduce((total, one) => total + one.length, 0)
export const label = (scene: number, shot: number) => `${scene + 1}${String.fromCharCode(65 + shot)}`

export type Placed = { shot: Shot; scene: Scene; label: string; start: number; sceneStart: number }
export function placed(scenes: readonly Scene[], all: readonly Scene[] = scenes): Placed[] {
  let start = 0
  return scenes.flatMap((scene) => {
    const sceneStart = start
    return scene.shots.map((shot, i) => {
      const one = { shot, scene, label: label(all.indexOf(scene), i), start, sceneStart }
      start += shot.length
      return one
    })
  })
}

export const inScene = (scene: Scene) => [...new Set(scene.shots.flatMap((one) => [...one.picture.people.map(({ who }) => who), ...(one.line ? [one.line.who] : [])]))]
export const scenesWith = (show: Show, who: string) => show.seasons.flatMap((season) => season.episodes.flatMap((episode) => episode.scenes.flatMap((scene, i) => (inScene(scene).includes(who) ? [{ season, episode, scene, number: i + 1 }] : []))))
export const inEpisode = (episode: Episode) => [...new Set(episode.scenes.flatMap(inScene))]
export const shotsWith = (show: Show, asset: Asset) => episodesOf(show).flatMap((episode) => placed(episode.scenes).filter(({ shot }) => asset.sets.includes(shot.picture.set) || (asset.sound && shot.picture.set === "pier")).map((one) => ({ ...one, episode })))

export const editShot = (show: Show, id: string, edit: (shot: Shot) => Shot): Show => ({
  ...show,
  seasons: show.seasons.map((season) => ({ ...season, episodes: season.episodes.map((episode) => ({ ...episode, scenes: episode.scenes.map((scene) => (scene.shots.some((one) => one.id === id) ? { ...scene, shots: scene.shots.map((one) => (one.id === id ? edit(one) : one)) } : scene)) })) })),
})
export const editScene = (show: Show, id: string, edit: (scene: Scene) => Scene): Show => ({
  ...show,
  seasons: show.seasons.map((season) => ({ ...season, episodes: season.episodes.map((episode) => ({ ...episode, scenes: episode.scenes.map((scene) => (scene.id === id ? edit(scene) : scene)) })) })),
})
export const editEpisode = (show: Show, id: string, edit: (episode: Episode) => Episode): Show => ({ ...show, seasons: show.seasons.map((season) => ({ ...season, episodes: season.episodes.map((episode) => (episode.id === id ? edit(episode) : episode)) })) })
export const editCharacter = (show: Show, id: string, edit: (character: Character) => Character): Show => ({ ...show, characters: show.characters.map((one) => (one.id === id ? edit(one) : one)) })
export const repicture = (shot: Shot, edit: (picture: Picture) => Picture): Shot => ({ ...shot, picture: edit(shot.picture), life: live(shot.life, { type: "changed" }) })
export function editParts(show: Show, asset: Asset, parts: Readonly<Record<string, string>>): Show {
  const used = new Set(shotsWith(show, asset).map(({ shot }) => shot.id))
  let next: Show = { ...show, parts: { ...show.parts, ...parts }, assets: show.assets.map((one) => ({ ...one, parts: one.parts.map((part) => (Object.hasOwn(parts, part.key) ? { ...part, value: parts[part.key]! } : part)) })) }
  for (const id of used) next = editShot(next, id, (shot) => ({ ...shot, life: live(shot.life, { type: "asset-changed" }) }))
  return next
}
