import { readFileSync } from "node:fs"

const { color } = JSON.parse(readFileSync(new URL("../src/theme/tokens.json", import.meta.url), "utf8"))
const value = (name, theme) => color.tokens.find((token) => token.name === name).value[theme]
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const pairs = [
  ...["window", "ground", "lane", "raised", "field", "field-hover"].flatMap((on) => [["ink", on, 4.5], ["ink-quiet", on, 4.5]]),
  ...["ground", "lane", "raised"].flatMap((on) => [["problem", on, 4.5], ["edge", on, 3], ["focus", on, 3], ["now", on, 3]]),
  ["suggested", "ground", 4.5], ["suggested", "lane", 4.5],
  ["on-ink", "ink", 4.5], ["on-now", "now", 4.5],
  ...["picture", "voice", "music", "words"].flatMap((kind) => [[`on-${kind}`, kind, 4.5], ["ink", kind, 3], ["now", kind, 1.5]]),
]
const low = color.themes.flatMap(({ id }) => pairs.map(([text, on, floor]) => ({ id, text, on, floor, got: ratio(value(text, id), value(on, id)) }))).filter(({ got, floor }) => got < floor)
for (const { id, text, on, floor, got } of low) console.error(`${id}: ${text} on ${on} is ${got.toFixed(2)}:1 and needs ${floor}:1`)
if (low.length) process.exit(1)
console.log(`${pairs.length * color.themes.length} colour pairs hold their contrast`)
