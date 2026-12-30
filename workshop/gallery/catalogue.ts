import type { ComponentType } from "react"
import Button from "../examples/button.tsx"
import buttonCode from "../examples/button.tsx?raw"
import IconButton from "../examples/icon-button.tsx"
import iconButtonCode from "../examples/icon-button.tsx?raw"
import Tooltip from "../examples/tooltip.tsx"
import tooltipCode from "../examples/tooltip.tsx?raw"
import Slider from "../examples/slider.tsx"
import sliderCode from "../examples/slider.tsx?raw"
import NumberField from "../examples/number-field.tsx"
import numberFieldCode from "../examples/number-field.tsx?raw"
import TextField from "../examples/text-field.tsx"
import textFieldCode from "../examples/text-field.tsx?raw"
import Select from "../examples/select.tsx"
import selectCode from "../examples/select.tsx?raw"
import Menu from "../examples/menu.tsx"
import menuCode from "../examples/menu.tsx?raw"
import Switch from "../examples/switch.tsx"
import switchCode from "../examples/switch.tsx?raw"
import Tabs from "../examples/tabs.tsx"
import tabsCode from "../examples/tabs.tsx?raw"
import Dialog from "../examples/dialog.tsx"
import dialogCode from "../examples/dialog.tsx?raw"
import Divider from "../examples/divider.tsx"
import dividerCode from "../examples/divider.tsx?raw"
import Viewer from "../examples/viewer.tsx"
import viewerCode from "../examples/viewer.tsx?raw"
import Scrubber from "../examples/scrubber.tsx"
import scrubberCode from "../examples/scrubber.tsx?raw"
import Transport from "../examples/transport.tsx"
import transportCode from "../examples/transport.tsx?raw"
import Timecode from "../examples/timecode.tsx"
import timecodeCode from "../examples/timecode.tsx?raw"
import LevelMeter from "../examples/level-meter.tsx"
import levelMeterCode from "../examples/level-meter.tsx?raw"
import Timeline from "../examples/timeline.tsx"
import timelineCode from "../examples/timeline.tsx?raw"
import Clip from "../examples/clip.tsx"
import clipCode from "../examples/clip.tsx?raw"
import TrackHeader from "../examples/track-header.tsx"
import trackHeaderCode from "../examples/track-header.tsx?raw"
import ZoomControl from "../examples/zoom-control.tsx"
import zoomControlCode from "../examples/zoom-control.tsx?raw"
import Keyframes from "../examples/keyframes.tsx"
import keyframesCode from "../examples/keyframes.tsx?raw"
import MediaItem from "../examples/media-item.tsx"
import SoundList from "../examples/sound-list.tsx"
import mediaItemCode from "../examples/media-item.tsx?raw"
import soundListCode from "../examples/sound-list.tsx?raw"
import PromptBox from "../examples/prompt-box.tsx"
import promptBoxCode from "../examples/prompt-box.tsx?raw"
import Take from "../examples/take.tsx"
import takeCode from "../examples/take.tsx?raw"
import EditList from "../examples/edit-list.tsx"
import editListCode from "../examples/edit-list.tsx?raw"
import Transcript from "../examples/transcript.tsx"
import transcriptCode from "../examples/transcript.tsx?raw"
import CaptionPicker from "../examples/caption-picker.tsx"
import captionPickerCode from "../examples/caption-picker.tsx?raw"
import Property from "../examples/property.tsx"
import propertyCode from "../examples/property.tsx?raw"
import ExportRow from "../examples/export-row.tsx"
import exportRowCode from "../examples/export-row.tsx?raw"
import TabStrip from "../examples/tab-strip.tsx"
import tabStripCode from "../examples/tab-strip.tsx?raw"
import Options from "../examples/options.tsx"
import optionsCode from "../examples/options.tsx?raw"
import SideList from "../examples/side-list.tsx"
import sideListCode from "../examples/side-list.tsx?raw"
import RowList from "../examples/row-list.tsx"
import rowListCode from "../examples/row-list.tsx?raw"
import SceneList from "../examples/scene-list.tsx"
import sceneListCode from "../examples/scene-list.tsx?raw"
import FocusWindow from "../examples/focus-window.tsx"
import focusWindowCode from "../examples/focus-window.tsx?raw"
import Chat from "../examples/chat.tsx"
import chatCode from "../examples/chat.tsx?raw"
import FloatingBox from "../examples/floating-box.tsx"
import floatingBoxCode from "../examples/floating-box.tsx?raw"
import MentionBox from "../examples/mention-box.tsx"
import mentionBoxCode from "../examples/mention-box.tsx?raw"
import PersonCard from "../examples/person-card.tsx"
import personCardCode from "../examples/person-card.tsx?raw"
import Avatar from "../examples/avatar.tsx"
import avatarCode from "../examples/avatar.tsx?raw"
import LineList from "../examples/line-list.tsx"
import lineListCode from "../examples/line-list.tsx?raw"
import Page from "../examples/page.tsx"
import pageCode from "../examples/page.tsx?raw"
import CameraMap from "../examples/camera-map.tsx"
import cameraMapCode from "../examples/camera-map.tsx?raw"
import RecordButton from "../examples/record-button.tsx"
import recordButtonCode from "../examples/record-button.tsx?raw"
import Pacing from "../examples/pacing.tsx"
import pacingCode from "../examples/pacing.tsx?raw"

export type Item = { name: string; id: string; layout: "row" | "form" | "wide" | "stack" | "full"; note: string; Example: ComponentType; code: string }

export const catalogue: readonly { name: string; items: readonly Item[] }[] = [
  {
    name: "Controls",
    items: [
      { name: "Button", id: "button", layout: "row", note: "One main button a screen.", Example: Button, code: buttonCode },
      { name: "Icon button", id: "icon-button", layout: "row", note: "Every one names itself and its key on hover.", Example: IconButton, code: iconButtonCode },
      { name: "Tooltip", id: "tooltip", layout: "row", note: "", Example: Tooltip, code: tooltipCode },
      { name: "Slider", id: "slider", layout: "form", note: "Drag, click or use the arrow keys. The value shows while you hold it.", Example: Slider, code: sliderCode },
      { name: "Number field", id: "number-field", layout: "row", note: "Drag sideways to change it, click to type, arrows to step. Shift goes ten times as far.", Example: NumberField, code: numberFieldCode },
      { name: "Text field", id: "text-field", layout: "form", note: "", Example: TextField, code: textFieldCode },
      { name: "Select", id: "select", layout: "form", note: "", Example: Select, code: selectCode },
      { name: "Menu", id: "menu", layout: "row", note: "", Example: Menu, code: menuCode },
      { name: "Switch", id: "switch", layout: "row", note: "", Example: Switch, code: switchCode },
      { name: "Tabs", id: "tabs", layout: "form", note: "", Example: Tabs, code: tabsCode },
      { name: "Dialog", id: "dialog", layout: "row", note: "", Example: Dialog, code: dialogCode },
      { name: "Divider", id: "divider", layout: "wide", note: "Drag to size two panels. Double-click to put it back.", Example: Divider, code: dividerCode },
    ],
  },
  {
    name: "Getting around",
    items: [
      { name: "Tab strip", id: "tab-strip", layout: "form", note: "A new tab opens the inbox. Delete closes one.", Example: TabStrip, code: tabStripCode },
      { name: "Options", id: "options", layout: "form", note: "", Example: Options, code: optionsCode },
      { name: "Side list", id: "side-list", layout: "form", note: "", Example: SideList, code: sideListCode },
      { name: "Row list", id: "row-list", layout: "wide", note: "A name and a few short values. Actions show on hover.", Example: RowList, code: rowListCode },
      { name: "Scene list", id: "scene-list", layout: "form", note: "Click picks a shot, double-click opens its scene, right-click for the rest.", Example: SceneList, code: sceneListCode },
      { name: "Focus window", id: "focus-window", layout: "row", note: "One thing, over everything else.", Example: FocusWindow, code: focusWindowCode },
    ],
  },
  {
    name: "Agents and people",
    items: [
      { name: "Chat", id: "chat", layout: "form", note: "Choices come up inside the talk.", Example: Chat, code: chatCode },
      { name: "Mention box", id: "mention-box", layout: "form", note: "Type @ and a letter, then Enter.", Example: MentionBox, code: mentionBoxCode },
      { name: "Floating box", id: "floating-box", layout: "form", note: "Stays at the bottom of what scrolls. Scroll down, or leave it a while, and it tucks into an icon.", Example: FloatingBox, code: floatingBoxCode },
      { name: "Person card", id: "person-card", layout: "row", note: "Hover a name for a card. ⌘ click opens the person.", Example: PersonCard, code: personCardCode },
      { name: "Avatar", id: "avatar", layout: "row", note: "", Example: Avatar, code: avatarCode },
      { name: "Page", id: "page", layout: "wide", note: "One page to write on. Enter goes on, Tab or a name and a colon starts a line, # starts a scene, @ offers people.", Example: Page, code: pageCode },
      { name: "Line list", id: "line-list", layout: "form", note: "Enter starts a line, Backspace joins two, ⌥ and an arrow moves one.", Example: LineList, code: lineListCode },
    ],
  },
  {
    name: "Directing",
    items: [
      { name: "Camera map", id: "camera-map", layout: "form", note: "Drag the camera around the people.", Example: CameraMap, code: cameraMapCode },
      { name: "Record button", id: "record-button", layout: "form", note: "Start turns into End, and it warns past the time it has.", Example: RecordButton, code: recordButtonCode },
      { name: "Pacing", id: "pacing", layout: "wide", note: "How tense each scene is, as wide as it is long.", Example: Pacing, code: pacingCode },
    ],
  },
  {
    name: "Playback",
    items: [
      { name: "Viewer", id: "viewer", layout: "wide", note: "Drag the picture, or a corner to scale it.", Example: Viewer, code: viewerCode },
      { name: "Scrubber", id: "scrubber", layout: "wide", note: "Hover to look ahead, drag to move.", Example: Scrubber, code: scrubberCode },
      { name: "Transport", id: "transport", layout: "wide", note: "", Example: Transport, code: transportCode },
      { name: "Timecode", id: "timecode", layout: "row", note: "Click to type a time.", Example: Timecode, code: timecodeCode },
      { name: "Level meter", id: "level-meter", layout: "row", note: "", Example: LevelMeter, code: levelMeterCode },
    ],
  },
  {
    name: "Timeline",
    items: [
      { name: "Timeline", id: "timeline", layout: "full", note: "Drag clips, pull their ends, drag along the ruler. ⌘ and scroll zooms at the pointer.", Example: Timeline, code: timelineCode },
      { name: "Clip", id: "clip", layout: "stack", note: "", Example: Clip, code: clipCode },
      { name: "Track header", id: "track-header", layout: "row", note: "", Example: TrackHeader, code: trackHeaderCode },
      { name: "Zoom control", id: "zoom-control", layout: "row", note: "", Example: ZoomControl, code: zoomControlCode },
      { name: "Keyframes", id: "keyframes", layout: "wide", note: "Drag a point.", Example: Keyframes, code: keyframesCode },
    ],
  },
  {
    name: "Library",
    items: [
      { name: "Media item", id: "media-item", layout: "wide", note: "Move across a shot to skim it.", Example: MediaItem, code: mediaItemCode },
      { name: "Sound list", id: "sound-list", layout: "wide", note: "Click to hear one. What is not there can be made.", Example: SoundList, code: soundListCode },
    ],
  },
  {
    name: "Making",
    items: [
      { name: "Prompt box", id: "prompt-box", layout: "form", note: "", Example: PromptBox, code: promptBoxCode },
      { name: "Take", id: "take", layout: "form", note: "", Example: Take, code: takeCode },
    ],
  },
  {
    name: "Assistant",
    items: [
      { name: "Edit list", id: "edit-list", layout: "form", note: "What the assistant changed, one answer at a time.", Example: EditList, code: editListCode },
    ],
  },
  {
    name: "Words",
    items: [
      { name: "Transcript", id: "transcript", layout: "form", note: "Drag across words and press Delete to cut them.", Example: Transcript, code: transcriptCode },
      { name: "Caption picker", id: "caption-picker", layout: "wide", note: "", Example: CaptionPicker, code: captionPickerCode },
    ],
  },
  {
    name: "Details",
    items: [
      { name: "Property", id: "property", layout: "form", note: "", Example: Property, code: propertyCode },
    ],
  },
  {
    name: "Export",
    items: [
      { name: "Export row", id: "export-row", layout: "form", note: "", Example: ExportRow, code: exportRowCode },
    ],
  },
]
