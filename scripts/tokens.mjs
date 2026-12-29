import { readFileSync, writeFileSync } from "node:fs"

const at = (path) => new URL(`../${path}`, import.meta.url)
const tokens = JSON.parse(readFileSync(at("src/theme/tokens.json"), "utf8"))
const themes = tokens.color.themes.map(({ id }) => id)
const lines = (list) => list.map(([name, value]) => `  --${name}: ${value};`).join("\n")
const themed = (theme) => [...tokens.color.tokens, ...tokens.shadow.tokens].map(({ name, value }) => [name, value[theme]])
const fixed = ["spacing", "radius", "motion"].flatMap((family) => tokens[family].tokens.map(({ name, value }) => [name, value]))
const families = Object.entries(tokens.type.families).map(([key, stack]) => [`font-${key}`, stack])
const faces = tokens.type.fonts.map((font) => `@font-face {\n  font-family: "${font.family}";\n  src: url("../${font.file}") format("woff2");\n  font-weight: ${font.weight};\n  font-display: swap;\n}`)
const sizes = tokens.type.groups.flatMap((group) => group.styles.flatMap((style) => [[`size-${style.name}`, style.fontSize], [`line-${style.name}`, style.lineHeight], [`weight-${style.name}`, `${style.fontWeight}`]]))
const styles = tokens.type.groups.flatMap((group) => group.styles.map((style) => `.${style.name} {\n  font-family: var(--font-${group.family});\n  font-size: var(--size-${style.name});\n  line-height: var(--line-${style.name});\n  font-weight: var(--weight-${style.name});\n  letter-spacing: ${style.letterSpacing ?? "0"};\n}`))

export const css = (fontRoot = "../") => [
  "/* Video — generated from tokens.json */",
  ...faces.map((face) => face.replace('url("../', `url("${fontRoot}`)),
  ...themes.map((theme, i) => `${i ? "" : ":root, "}[data-theme="${theme}"] {\n  color-scheme: ${theme};\n${lines(themed(theme))}\n}`),
  `@media (prefers-color-scheme: light) {\n:root:not([data-theme]) {\n  color-scheme: light;\n${lines(themed("light"))}\n}\n}`,
  `:root {\n${lines([...fixed, ...families, ...sizes])}\n}`,
  ...styles,
].join("\n\n") + "\n"

if (process.argv[1]?.endsWith("tokens.mjs")) {
  const wanted = css("../../")
  const path = at("src/theme/tokens.css")
  if (!process.argv.includes("--check")) writeFileSync(path, wanted)
  else if (readFileSync(path, "utf8") !== wanted) {
    console.error("src/theme/tokens.css is out of date. Run pnpm tokens.")
    process.exit(1)
  }
}
