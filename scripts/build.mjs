import { cpSync, rmSync } from "node:fs"
import { build } from "esbuild"

rmSync("dist", { recursive: true, force: true })
await build({ entryPoints: { index: "src/index.ts" }, bundle: true, format: "esm", outdir: "dist", packages: "external", jsx: "automatic", target: "es2022", banner: { js: '"use client"' } })
await build({ entryPoints: { styles: "src/styles.css" }, bundle: true, outdir: "dist", loader: { ".woff2": "file" }, assetNames: "[name]" })
cpSync("src/theme/tokens.json", "dist/tokens.json")
