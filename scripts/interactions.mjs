import assert from "node:assert/strict"
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join, normalize } from "node:path"
import { chromium } from "playwright"

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2" }
const server = createServer(async ({ url, headers }, response) => {
  const path = normalize(new URL(url, "http://local").pathname).replace(/\/$/, "/index.html")
  const body = await readFile(join("out", path)).catch(() => null)
  if (!body) return response.writeHead(404).end()
  const type = { "content-type": types[extname(path)] ?? "application/octet-stream", "accept-ranges": "bytes" }
  const range = /bytes=(\d+)-(\d*)/.exec(headers.range ?? "")
  if (!range) return response.writeHead(200, type).end(body)
  const from = Number(range[1])
  const to = range[2] ? Number(range[2]) : body.length - 1
  response.writeHead(206, { ...type, "content-range": `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1))
})
await new Promise((done) => server.listen(0, "127.0.0.1", done))
const home = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const wanted = process.argv.slice(2).join(" ").toLowerCase().split("; ")
const shots = process.env.SHOTS
const [part, parts] = (process.env.PART ?? "0/1").split("/").map(Number)

const checks = []
const large = { width: 1440, height: 900 }
const check = (name, run, size = large) => checks.push({ name, run, size, at: "#bench" })
const inStudio = (name, at, run, size = large) => checks.push({ name, run, size, at })

const centre = async (target) => {
  const box = await target.boundingBox()
  assert(box, "it is on screen")
  return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 }
}
const drag = async (page, from, by, during) => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(from.x + (by.x ?? 0) * (i / 8), from.y + (by.y ?? 0) * (i / 8))
  await during?.()
  await page.mouse.up()
}
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" })
const slider = (page, name) => page.getByRole("slider", { name, exact: true })
const clip = (page, name) => page.locator(".cr-timeline .cr-clip").filter({ hasText: name }).first()
const number = async (target) => Number(await target.getAttribute("aria-valuenow"))
const playhead = (page) => number(slider(page, "Playhead"))
const near = (a, b, by, what) => assert(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`)

check("a slider follows the pointer, shows its value, and undoes in one step", async (page) => {
  const size = slider(page, "Size")
  const before = await number(size)
  const at = await centre(size)
  await drag(page, { x: at.cx, y: at.cy }, { x: 40 }, async () => {
    const say = page.locator(".cr-slider-knob[aria-label=Size] .cr-slider-say")
    await page.waitForFunction((node) => Number(getComputedStyle(node).opacity) > 0.95, await say.elementHandle())
    assert.equal(await say.innerText(), `${await number(size)}%`)
  })
  const after = await number(size)
  assert(after > before + 50, `${before} to ${after}`)
  assert.equal(await number(page.getByRole("spinbutton", { name: "Size value" })), after)
  await button(page, "Undo adjustment").click()
  assert.equal(await number(size), before)
})

check("a slider steps with the arrow keys", async (page) => {
  const light = slider(page, "Light")
  await light.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  assert.equal(await number(light), 2)
})

check("the reset button puts a value back", async (page) => {
  await slider(page, "Warmth").focus()
  await page.keyboard.press("End")
  assert.equal(await number(slider(page, "Warmth")), 100)
  await button(page, "Reset warmth").click()
  assert.equal(await number(slider(page, "Warmth")), 0)
})

check("a number field drags sideways, takes typing, and clamps", async (page) => {
  const field = page.getByRole("spinbutton", { name: "Opacity value" })
  const at = await centre(field)
  await drag(page, { x: at.cx, y: at.cy }, { x: -60 })
  assert.equal(await number(field), 70)
  await field.click()
  await page.keyboard.type("250")
  await page.keyboard.press("Enter")
  assert.equal(await number(field), 100)
})

check("tooltips open after a pause, name the key, and close", async (page) => {
  await button(page, "Split").hover()
  const tip = page.locator(".cr-tooltip")
  await tip.waitFor()
  assert.match(await tip.innerText(), /Split\s*S/)
  await button(page, "Snapping").hover()
  await page.locator(".cr-tooltip", { hasText: "Snapping" }).waitFor()
  await page.mouse.move(700, 300)
  await page.locator(".cr-tooltip").waitFor({ state: "detached" })
})

check("every icon button has a tooltip", async (page) => {
  for (const one of await page.locator(".ed .cr-icon-button:visible:not(:disabled)").all()) {
    if (await one.evaluate((node) => !!node.closest(".cr-property, .cr-track-header"))) continue
    const name = await one.getAttribute("aria-label")
    await one.hover()
    await page.locator(".cr-tooltip", { hasText: name }).first().waitFor({ timeout: 2000 })
  }
})

check("the scrubber looks ahead on hover and seeks on drag", async (page) => {
  const bar = slider(page, "Position")
  const at = await centre(bar)
  await page.mouse.move(at.x + at.width * 0.75, at.cy)
  assert.match(await page.locator(".cr-scrubber-peek").innerText(), /^00:00:2\d/)
  const before = await playhead(page)
  assert.equal(before, 168)
  await drag(page, { x: at.x + at.width * 0.25, y: at.cy }, { x: at.width * 0.25 })
  near(await playhead(page), (await number(bar)), 0, "playhead and scrubber")
  near(await number(bar), Number(await bar.getAttribute("aria-valuemax")) / 2, 3, "half way")
})

check("the ruler shows a time on hover and seeks on drag", async (page) => {
  const at = await centre(page.locator(".cr-ruler-row"))
  await page.mouse.move(at.x + 150, at.cy)
  assert.equal(await page.locator(".cr-hover-time").innerText(), "00:00:04:04")
  await drag(page, { x: at.x + 150, y: at.cy }, { x: 150 })
  assert.equal(await playhead(page), 200)
})

check("play runs the picture and the clock, space pauses", async (page) => {
  await button(page, "Play").click()
  await page.waitForTimeout(900)
  const video = await page.locator(".ed-footage video").first().evaluate((node) => ({ paused: node.paused, time: node.currentTime, ready: node.readyState }))
  assert(!video.paused && video.ready >= 2, JSON.stringify(video))
  await page.mouse.move(700, 300)
  await page.keyboard.press("Space")
  const at = await playhead(page)
  assert(at > 176, `the playhead moved to ${at}`)
  await page.waitForTimeout(200)
  assert.equal(await playhead(page), at)
})

check("arrow keys step a frame, home and end jump", async (page) => {
  await page.mouse.move(700, 300)
  await page.keyboard.press("ArrowRight")
  assert.equal(await playhead(page), 169)
  await page.keyboard.press("Shift+ArrowLeft")
  assert.equal(await playhead(page), 159)
  await page.keyboard.press("Home")
  assert.equal(await playhead(page), 0)
})

check("typing a time seeks", async (page) => {
  await page.locator(".cr-transport .cr-timecode").first().click()
  await page.keyboard.press("ControlOrMeta+a")
  await page.keyboard.type("00:00:10:00")
  await page.keyboard.press("Enter")
  assert.equal(await playhead(page), 240)
})

check("a clip moves, snaps, and undoes", async (page) => {
  const words = clip(page, "Two days in the dunes")
  const at = await centre(words)
  await drag(page, { x: at.cx, y: at.cy }, { x: 93 }, () => page.locator(".cr-snap").waitFor({ timeout: 1000 }))
  const moved = await centre(words)
  assert(moved.x > at.x + 80, `moved ${moved.x - at.x}`)
  await page.keyboard.press("ControlOrMeta+z")
  near((await centre(words)).x, at.x, 0.5, "back where it was")
  await page.keyboard.press("ControlOrMeta+Shift+z")
  near((await centre(words)).x, moved.x, 0.5, "moved again")
})

check("escape gives up a drag", async (page) => {
  const words = clip(page, "Two days in the dunes")
  const at = await centre(words)
  await drag(page, { x: at.cx, y: at.cy }, { x: 60 }, () => page.keyboard.press("Escape"))
  near((await centre(words)).x, at.x, 0.5, "it never moved")
})

check("a clip trims from its end and never over its neighbour", async (page) => {
  const dunes = clip(page, "Dunes, first light")
  const at = await centre(dunes)
  const grip = dunes.locator('.cr-grip[data-side="end"]')
  const end = await centre(grip)
  await drag(page, { x: end.cx, y: end.y + 10 }, { x: -60 })
  near((await centre(dunes)).width, at.width - 60, 13, "shorter")
  const again = await centre(grip)
  await drag(page, { x: again.cx, y: again.y + 10 }, { x: 200 })
  const next = await centre(clip(page, "Ridges in mist"))
  const now = await centre(dunes)
  assert(now.x + now.width <= next.x + 1.5, "it stops at the next clip")
})

check("s splits, delete removes", async (page) => {
  const count = () => page.locator('.cr-clip[data-kind="picture"]').count()
  const before = await count()
  await page.mouse.move(700, 300)
  await page.keyboard.press("s")
  assert.equal(await count(), before + 1)
  await clip(page, "Ridges in mist").click()
  await button(page, "Delete").click()
  assert.equal(await count(), before)
})

check("the timeline zooms with the slider, the keys and the wheel", async (page) => {
  const width = async () => (await centre(clip(page, "Last town"))).width
  const start = await width()
  await button(page, "Zoom in").click()
  const closer = await width()
  assert(closer > start * 1.1)
  const at = await centre(clip(page, "Last town"))
  await page.mouse.move(at.cx, at.cy)
  await page.keyboard.down("Control")
  await page.mouse.wheel(0, 60)
  await page.keyboard.up("Control")
  await page.waitForTimeout(100)
  assert((await width()) < closer)
  await button(page, "Fit everything").click()
  const box = await centre(page.locator(".cr-timeline"))
  const last = await centre(clip(page, "Slow walk"))
  assert(last.x + last.width <= box.x + box.width, "all of it is in view")
})

check("media drags onto the timeline and double-click adds it", async (page) => {
  const count = () => page.locator('.cr-clip[data-kind="picture"]').count()
  const before = await count()
  const row = await centre(clip(page, "Above the cloud"))
  const lanes = await centre(page.locator(".cr-timeline"))
  await page.getByRole("button", { name: "Open water, 0:08" }).dragTo(page.locator(".cr-timeline"), { targetPosition: { x: row.x + row.width + 40 - lanes.x, y: row.cy - lanes.y } })
  assert.equal(await count(), before + 1)
  await page.getByRole("button", { name: "Ridges in mist, 0:08" }).dblclick()
  const added = await centre(page.locator(".cr-clip[data-selected]", { hasText: "Ridges in mist" }))
  assert(added.x < lanes.x + lanes.width, "the new clip is in view")
})

check("the timeline follows the playhead when zoomed in", async (page) => {
  for (let i = 0; i < 3; i++) await button(page, "Zoom in").click()
  await page.mouse.move(700, 300)
  await page.keyboard.press("End")
  const box = await centre(page.locator(".cr-timeline"))
  const at = await centre(page.locator(".cr-playhead"))
  assert(at.x > box.x + 168 && at.x < box.x + box.width, `the playhead is at ${at.x}`)
})

check("a shot skims under the pointer", async (page) => {
  const face = page.getByRole("button", { name: "Open water, 0:08" }).locator(".cr-media-face")
  const at = await centre(face)
  await page.mouse.move(at.x + 4, at.cy)
  const first = await face.evaluate((node) => node.style.backgroundPosition)
  await page.mouse.move(at.x + at.width - 4, at.cy)
  assert.notEqual(await face.evaluate((node) => node.style.backgroundPosition), first)
})

check("search filters the library", async (page) => {
  await page.getByRole("searchbox", { name: "Search media" }).fill("dun")
  assert.equal(await page.locator(".cr-media").count(), 1)
})

check("words cut the film and come back", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  const word = page.locator(".cr-transcript button", { hasText: "Um," })
  const length = async () => (await centre(clip(page, "Above the cloud"))).x
  const before = await length()
  await word.click()
  await button(page, "Cut “Um”").click()
  assert((await length()) < before)
  assert.equal(await word.getAttribute("data-cut"), "true")
  await page.keyboard.press("ControlOrMeta+z")
  assert.equal(await length(), before)
})

check("dragging across words picks them", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  const words = page.locator(".cr-transcript button")
  await words.nth(3).scrollIntoViewIfNeeded()
  const a = await centre(words.nth(0))
  const b = await centre(words.nth(3))
  await drag(page, { x: a.cx, y: a.cy }, { x: b.cx - a.cx, y: b.cy - a.cy })
  await button(page, "Cut 4 words").waitFor({ timeout: 1000 })
})

check("a caption look shows on the picture", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  await page.locator(".cr-captions label", { hasText: "Paper" }).click()
  await page.locator('.cr-picture .cr-caption[data-look="paper"]').waitFor({ timeout: 1000 })
})

check("the assistant’s cuts are kept, left out and undone", async (page) => {
  await page.getByRole("tab", { name: "Assistant" }).click()
  const rows = page.locator(".cr-edits li")
  await rows.nth(0).getByRole("button", { name: /^Keep/ }).click()
  assert.match(await rows.nth(0).innerText(), /Kept/)
  await rows.nth(1).getByRole("button", { name: "Leave it out" }).click()
  assert.match(await rows.nth(1).innerText(), /Left out/)
  await rows.nth(1).getByRole("button", { name: /^Undo/ }).click()
  assert.doesNotMatch(await rows.nth(1).innerText(), /Left out/)
})

check("asking for a shot makes a take", async (page) => {
  await page.getByRole("tab", { name: "Make" }).click()
  const before = await page.locator(".cr-take").count()
  await page.locator(".cr-prompt textarea").fill("Rain on a tent")
  await page.getByRole("combobox", { name: "Model" }).click()
  await page.getByRole("option", { name: "Veo" }).click()
  await page.keyboard.press("Escape")
  await button(page, "Make").click()
  assert.equal(await page.locator(".cr-take").count(), before + 1)
  assert.match(await page.locator(".cr-take").first().innerText(), /Rain on a tent/)
})

check("panels size by dragging and go back on double-click", async (page) => {
  const side = page.locator('.ed-side[data-side="left"]')
  const before = (await centre(side)).width
  const edge = await centre(page.getByRole("separator", { name: "Library width" }))
  await drag(page, { x: edge.cx, y: edge.cy }, { x: 60 })
  near((await centre(side)).width, before + 60, 1, "wider")
  await page.getByRole("separator", { name: "Library width" }).dblclick()
  near((await centre(side)).width, before, 1, "back")
  await button(page, "Hide library").click()
  assert.equal(await side.count(), 0)
})

check("the picture moves and scales on the viewer", async (page) => {
  const box = page.locator(".cr-box")
  const at = await centre(box)
  await drag(page, { x: at.cx, y: at.cy }, { x: -50, y: -20 })
  near((await centre(box)).x, at.x - 50, 1.5, "moved")
  const corner = await centre(box.locator(".cr-handle").last())
  await drag(page, { x: corner.cx, y: corner.cy }, { x: -120 })
  near((await centre(box)).width, at.width - 120, 2, "smaller")
  assert((await number(slider(page, "Size"))) < 100)
})

check("menus open, move with the arrows, and act", async (page) => {
  await button(page, "Two days in the dunes").first().click()
  await page.getByRole("menuitem", { name: /Light theme/ }).click()
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light")
})

check("export opens, runs and finishes", async (page) => {
  await button(page, "Export").click()
  await page.getByRole("combobox", { name: "Size" }).click()
  await page.getByRole("option", { name: "4K" }).click()
  await page.getByRole("switch", { name: "Captions" }).click()
  await button(page, "Export video").click()
  await page.getByRole("dialog").getByText("Sample: no file was written.").waitFor({ timeout: 10000 })
  await button(page, "Done").click()
  await page.getByRole("dialog").waitFor({ state: "detached" })
})

check("a track mutes and locks", async (page) => {
  await page.locator(".cr-track-header", { hasText: "Music" }).hover()
  await page.locator(".cr-track-header", { hasText: "Music" }).getByRole("button").last().click()
  assert.equal(await clip(page, "Slow walk").getAttribute("data-muted"), "true")
})

check("a finished film plays again from the start", async (page) => {
  await button(page, "Loop").click()
  await page.keyboard.press("End")
  const end = await playhead(page)
  await button(page, "Play").click()
  await until("it starts again", async () => (await playhead(page)) > 0 && (await playhead(page)) < end / 2)
  await button(page, "Pause").click()
})

check("a dragged clip stays under the pointer while the timeline scrolls", async (page) => {
  for (let i = 0; i < 4; i++) await button(page, "Zoom in").click()
  const lane = await centre(page.locator(".cr-timeline"))
  const one = page.locator(".cr-timeline .cr-clip[data-kind=picture]").first()
  const at = await centre(one)
  await page.mouse.move(Math.min(at.cx, lane.x + 300), at.cy)
  await page.mouse.down()
  await page.mouse.move(lane.x + lane.width - 60, at.cy, { steps: 6 })
  const scrolled = () => page.locator(".cr-timeline").evaluate((node) => node.scrollLeft)
  for (let i = 0; i < 260 && (await scrolled()) < at.width + 60; i++) await page.mouse.move(lane.x + lane.width - 4 - (i % 2), at.cy)
  assert((await scrolled()) >= at.width + 60, "its first place is out of view")
  await page.waitForTimeout(100)
  assert.equal(await page.locator(".cr-clip[data-lifted]").count(), 1)
  await page.keyboard.press("Escape")
  await page.mouse.up()
})

check("a keyframe drags, steps with the arrows, and stops at its neighbours", async (page) => {
  await page.evaluate(() => (location.hash = "#components"))
  const points = page.locator("#keyframes .cr-keyframe")
  await page.locator("#keyframes").scrollIntoViewIfNeeded()
  const frames = () => points.evaluateAll((all) => all.map((one) => Number(/frame (\d+)/.exec(one.getAttribute("aria-label"))[1])))
  const at = await centre(points.nth(1))
  await drag(page, { x: at.cx, y: at.cy }, { x: 2000 })
  assert.deepEqual(await frames(), [20, 149, 150, 180])
  await drag(page, { x: (await centre(points.nth(1))).cx, y: at.cy }, { x: -2000 })
  assert.deepEqual(await frames(), [20, 21, 150, 180])
  await points.nth(1).press("ArrowRight")
  await points.nth(1).press("ArrowDown")
  assert.match(await points.nth(1).getAttribute("aria-label"), /99% at frame 22/)
})

check("the export dialog's close button names itself", async (page) => {
  await button(page, "Export").first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).hover()
  await page.locator(".cr-tooltip").filter({ hasText: "Close" }).waitFor()
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()
  await page.getByRole("dialog").waitFor({ state: "detached" })
})

check("the components page opens and shows code", async (page) => {
  await button(page, "Components").click()
  await page.locator("#slider").scrollIntoViewIfNeeded()
  await page.locator("#slider").getByRole("button", { name: "Show code" }).click()
  assert.match(await page.locator("#slider pre").innerText(), /@nessalabs\/video-ui/)
  await button(page, "Studio").click()
  await page.locator(".st .cr-timeline").waitFor()
})

const scenes = (page) => page.getByRole("group", { name: "Scenes" })
const inScene = (page) => page.getByRole("dialog")
const send = async (page, box, text) => {
  await page.getByRole("textbox", { name: box }).fill(text)
  await page.keyboard.press("Enter")
}
const choose = async (page, name, option) => {
  await page.getByRole("combobox", { name, exact: true }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}
const looks = async (page) => page.locator((await page.locator(".cr-focus canvas").count()) ? ".cr-focus canvas" : ".cr-viewer canvas").first().evaluate((node) => {
  const small = document.createElement("canvas")
  small.width = 64
  small.height = 36
  const pen = small.getContext("2d", { willReadFrequently: true })
  pen.drawImage(node, 0, 0, 64, 36)
  return [...pen.getImageData(0, 0, 64, 36).data]
})
const differ = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length
const settled = async (page) => {
  let last = await looks(page)
  let still = 0
  for (let i = 0; i < 60 && still < 5; i++) {
    await page.waitForTimeout(100)
    const next = await looks(page)
    still = differ(last, next) < 0.01 && next.some((value, k) => k % 4 !== 3 && value > 12) ? still + 1 : 0
    last = next
  }
  return last
}
const until = async (what, test) => {
  for (let i = 0; i < 80; i++) {
    if (await test()) return
    await new Promise((done) => setTimeout(done, 100))
  }
  assert.fail(what)
}

inStudio("hovering a shot plays it in the viewer, and leaving goes back", "", async (page) => {
  const before = await settled(page)
  await scenes(page).getByText("June, not looking at the lantern").hover()
  await until("the picture changes", async () => differ(before, await looks(page)) > 8)
  const first = await looks(page)
  await until("it plays", async () => differ(first, await looks(page)) > 0.02)
  await page.getByRole("slider", { name: "Playhead" }).hover()
  await until("it goes back", async () => differ(before, await looks(page)) < 1)
})

inStudio("F and right-click both open a shot's scene, and Escape goes back", "", async (page) => {
  await scenes(page).getByText("Bram over her shoulder").click()
  await page.keyboard.press("f")
  await inScene(page).getByRole("combobox", { name: "Scene", exact: true }).filter({ hasText: "The pier" }).waitFor()
  await page.keyboard.press("Escape")
  await inScene(page).waitFor({ state: "detached" })
  await page.locator('.cr-clip[aria-label^="3B"]').click({ button: "right" })
  await page.getByRole("menuitem", { name: /Focus on 3B/ }).click()
  await inScene(page).getByRole("combobox", { name: "Scene", exact: true }).filter({ hasText: "Radio room" }).waitFor()
})

inStudio("dragging a shot moves it past the next one, and undo puts it back", "", async (page) => {
  const names = () => page.locator(".cr-clip[data-kind=picture]").evaluateAll((all) => all.sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x).map((one) => one.getAttribute("aria-label").replace(/^\S+ /, "")))
  const before = await names()
  const one = await centre(page.locator('.cr-clip[aria-label^="2B"]'))
  const next = await centre(page.locator('.cr-clip[aria-label^="2C"]'))
  await drag(page, { x: one.cx, y: one.cy }, { x: next.x + next.width - one.cx + 6 })
  const after = await names()
  assert.deepEqual([after[4], after[5]], [before[5], before[4]])
  await page.keyboard.press("Control+z")
  assert.deepEqual(await names(), before)
})

inStudio("talking changes the drawn person, and undo changes them back", "#/edit/s1/e3/e3s2", async (page) => {
  const before = await settled(page)
  await send(page, "Message about The pier", "put @june in a red coat, looking away")
  await page.getByText(/is in the red coat/).waitFor()
  await until("the picture changes", async () => differ(before, await looks(page)) > 0.1)
  await button(page, "Undo").last().click()
  await page.getByText("Undone").waitFor()
  await until("the picture is back", async () => differ(before, await looks(page)) < 0.05)
})

inStudio("outfits come up as pictures in the chat, and picking one dresses the scene", "#/edit/s1/e3/e3s2", async (page) => {
  const before = await settled(page)
  await send(page, "Message about The pier", "show me three outfits for @june")
  const options = page.locator(".cr-chat-options button")
  await options.first().waitFor()
  assert.equal(await options.locator("img").count(), 3)
  await options.first().click()
  assert.equal(await options.first().getAttribute("aria-pressed"), "true")
  await until("the picture changes", async () => differ(before, await looks(page)) > 0.3)
})

inStudio("@ offers people, and Enter puts the name in", "#/edit/s1/e3/e3s2", async (page) => {
  const box = page.getByRole("textbox", { name: "Message about The pier" })
  await box.click()
  await page.keyboard.type("make @br")
  await page.getByRole("option", { name: /Bram Teller/ }).waitFor()
  await page.keyboard.press("Enter")
  assert.equal(await box.inputValue(), "make @bram ")
})

inStudio("dragging the picture turns the camera in one undo step", "#/edit/s1/e3/e3s2", async (page) => {
  const before = await settled(page)
  await page.getByRole("tab", { name: "Edit", exact: true }).click()
  await page.getByRole("tab", { name: "Camera" }).click()
  const angle = await number(slider(page, "Angle"))
  const view = await centre(page.locator(".st-scene-view"))
  await drag(page, { x: view.cx, y: view.cy }, { x: 120 })
  assert(Math.abs((await number(slider(page, "Angle"))) - angle) > 20)
  await until("the picture turns", async () => differ(before, await looks(page)) > 2)
  await button(page, "Undo camera").click()
  assert.equal(await number(slider(page, "Angle")), angle)
})

inStudio("a recorded move warns past the scene's time, and keeping it plays it back", "#/edit/s1/e3/e3s1", async (page) => {
  await page.getByRole("tab", { name: "Edit", exact: true }).click()
  const time = page.getByRole("spinbutton", { name: "Scene time" })
  await time.dblclick()
  await time.press("Control+a")
  await time.pressSequentially("7.5")
  await time.press("Enter")
  await page.getByRole("tab", { name: "Camera" }).click()
  await button(page, "Record camera movement").click()
  await button(page, "End recording").waitFor()
  const view = await centre(page.locator(".st-scene-view"))
  await drag(page, { x: view.cx, y: view.cy }, { x: 200 })
  await page.getByText(/over the scene.s time/).waitFor()
  await button(page, "End recording").click()
  await page.getByText(/s recorded/).waitFor()
  await button(page, "Keep").click()
  await page.getByRole("combobox", { name: "Camera move" }).filter({ hasText: "Your recording" }).waitFor()
})

inStudio("clicking a sound shows its settings, with five versions to choose from", "#/edit/s1/e3/e3s2", async (page) => {
  await inScene(page).locator('.cr-clip[aria-label="Foghorn"]').click()
  await page.getByRole("heading", { name: "Foghorn" }).waitFor()
  await button(page, "Make five versions").click()
  await page.getByRole("radio", { name: "Version 3" }).click()
  assert.equal(await page.getByRole("radio", { name: "Version 3" }).getAttribute("aria-checked"), "true")
  await button(page, "Back to the shot").click()
  await page.getByRole("tablist", { name: "Shot settings" }).waitFor()
})

inStudio("music moved inside one scene keeps its length across the episode", "#/edit/s1/e3", async (page) => {
  const music = page.locator('.cr-clip[aria-label="Low strings"]:visible')
  const before = await centre(music)
  await page.keyboard.press("f")
  await button(page, "Next scene").click()
  await page.getByRole("combobox", { name: "Scene", exact: true }).filter({ hasText: "The pier" }).waitFor()
  const inside = await centre(inScene(page).locator('.cr-clip[aria-label="Low strings"]'))
  await drag(page, { x: inside.cx, y: inside.cy }, { x: 60 })
  await page.keyboard.press("Escape")
  await inScene(page).waitFor({ state: "detached" })
  const after = await centre(music)
  near(after.width, before.width, 1, "width")
  assert(after.x > before.x + 5, `${before.x} to ${after.x}`)
})

inStudio("a voice clip is deleted from the episode, and undone", "#/edit/s1/e3", async (page) => {
  const voices = page.locator('.cr-clip[data-kind="voice"]')
  const before = await voices.count()
  await voices.first().click()
  await page.keyboard.press("Delete")
  await until("one voice is gone", async () => (await voices.count()) === before - 1)
  await page.keyboard.press("ControlOrMeta+z")
  await until("it is back", async () => (await voices.count()) === before)
})

inStudio("a sound changed or deleted while it plays never plays twice", "#/edit/s1/e3/e3s2", async (page) => {
  await page.evaluate(() => {
    window.sounding = 0
    const { connect } = AudioNode.prototype
    AudioNode.prototype.connect = function (to, ...more) {
      if (to instanceof AudioDestinationNode) window.sounding += 1
      return connect.call(this, to, ...more)
    }
    const { setTargetAtTime } = AudioParam.prototype
    AudioParam.prototype.setTargetAtTime = function (...given) {
      window.sounding -= 1
      return setTargetAtTime.apply(this, given)
    }
  })
  const sounding = () => page.evaluate(() => window.sounding)
  await inScene(page).locator('.cr-clip[aria-label="Waves"]').click()
  await button(page, "Play").first().click()
  await until("it plays", async () => (await sounding()) > 0)
  const playing = await sounding()
  await slider(page, "Volume").press("ArrowLeft")
  await slider(page, "Volume").press("ArrowLeft")
  await page.waitForTimeout(150)
  assert.equal(await sounding(), playing)
  await inScene(page).locator('.cr-clip[aria-label="Waves"]').press("Delete")
  await until("it stops", async () => (await sounding()) === playing - 1)
  await button(page, "Pause").first().click()
  await until("all is quiet", async () => (await sounding()) === 0)
})

inStudio("a transition is changed on the right, and shows on the timeline", "#/edit/s1/e3/e3s2", async (page) => {
  await button(page, "Cut to 2C").click()
  await choose(page, "Transition", "Dissolve")
  await button(page, "Dissolve to 2C").waitFor()
})

inStudio("okay makes the video, stop stops it, and it can be made again", "#/edit/s1/e3/e3s3", async (page) => {
  await page.getByRole("button", { name: /Okay, make the video/ }).click()
  await page.getByText("Making 3 videos").waitFor()
  await button(page, "Stop").click()
  await page.getByRole("button", { name: /Make the video/ }).click()
  await page.getByText("Video is ready").waitFor({ timeout: 12000 })
})

inStudio("a change after the video marks it old, with what it costs to make again", "#/edit/s1/e3/e3s1", async (page) => {
  await page.getByText("Video is ready").waitFor()
  await send(page, "Message about Boathouse kitchen", "make it warmer")
  await page.getByRole("button", { name: /Make 1 again/ }).waitFor()
})

inStudio("colouring an asset changes its clips, and chosen videos can be made again", "#/asset/s1/-/a-kettle", async (page) => {
  await button(page, "Edit").click()
  await page.getByLabel("Enamel").fill("#2f7d4a")
  await page.getByRole("button", { name: /Regenerate 5 videos/ }).waitFor()
  await page.getByRole("checkbox").first().uncheck()
  await page.getByRole("button", { name: /Regenerate 4 videos/ }).waitFor()
  await button(page, "Done").click()
  await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: "Versions" }).click()
  await page.getByText("Before this change").hover()
  await button(page, "Use this").first().click()
  await page.getByText("Before going back").waitFor()
})

inStudio("the script shows only one person when asked, and a line changes the episode", "#/script/s1/e3", async (page) => {
  await page.getByRole("button", { name: "Said by Noor Hadley" }).first().click()
  await page.getByRole("menuitem", { name: "Only Noor’s lines" }).click()
  assert.deepEqual([...new Set(await page.locator('.cr-block[data-kind="said"]:not([data-off]) .cr-person').allInnerTexts())], ["Noor"])
  await button(page, "Show everyone").click()
  assert.equal(await page.locator(".cr-block[data-off]").count(), 0)
  await page.getByText("I was asleep.").click()
  await page.keyboard.press("End")
  await page.keyboard.press("Control+Shift+ArrowLeft")
  await page.keyboard.press("Control+Shift+ArrowLeft")
  await page.keyboard.type("awake.")
  await choose(page, "Page", "Edit")
  await page.locator('.cr-clip[aria-label="June: I was awake."]').waitFor()
})

inStudio("a new tab opens the inbox, and the first tab is as it was", "", async (page) => {
  await scenes(page).getByText("Noor at the door").click()
  const at = await playhead(page)
  await button(page, "New tab").click()
  await page.getByRole("heading", { name: "Inbox" }).waitFor()
  await page.getByRole("tab", { name: /The wrong light/ }).click()
  assert.equal(await playhead(page), at)
})

inStudio("the inbox sorts what is dropped in, and links to where it went", "#/inbox", async (page) => {
  await send(page, "Add to the inbox", "What if Bram lost his cap?")
  const row = page.getByRole("row").filter({ hasText: "lost his cap" })
  await row.getByText("Story idea").waitFor()
  await row.getByRole("button", { name: "Bram Teller" }).click()
  await page.getByRole("heading", { name: "Bram Teller", level: 1 }).waitFor()
})

inStudio("describing someone draws them, and adding them opens their page", "#/create", async (page) => {
  await send(page, "Describe it", "A tall old captain called Ida Marsh in a blue coat")
  await page.locator(".st-made img").waitFor()
  assert.equal(await page.getByRole("textbox", { name: "Name" }).inputValue(), "Ida Marsh")
  await page.getByRole("button", { name: /^Add to/ }).click()
  await page.getByRole("heading", { name: "Ida Marsh", level: 1 }).waitFor()
})

inStudio("clothes that change mid-scene are found, linked and matched", "#/character/s1/-/june/consistency", async (page) => {
  await button(page, "Red jumper in 2B").waitFor()
  await button(page, "Match the rest").click()
  await button(page, "Red jumper in 2B").waitFor({ state: "detached" })
})

inStudio("the project agent drafts a scene and opens it", "", async (page) => {
  await page.keyboard.press("Control+l")
  await send(page, "Message the agent", "add a scene where @june climbs the lighthouse at night")
  await button(page, "Open scene 5").click()
  await inScene(page).getByRole("combobox", { name: "Scene", exact: true }).filter({ hasText: "5" }).waitFor()
})

inStudio("what the agent did links to the exact place", "", async (page) => {
  await button(page, "Agent").click()
  await page.getByRole("tab", { name: "Done", exact: true }).click()
  await page.getByRole("button", { name: /lantern closer in 2B/ }).click()
  await inScene(page).getByText(/2B/).first().waitFor()
  assert((await playhead(inScene(page))) > 60)
})

inStudio("an open thing's parts are tabs that stay at the top, with the sidebar open or not", "", async (page) => {
  assert(!(await page.locator(".st-sides").isVisible()))
  await page.getByRole("tab", { name: "Mara Voss" }).click()
  const tabs = page.getByRole("navigation", { name: "Sections" })
  assert(await page.locator(".st-sides").isVisible())
  await tabs.getByRole("button", { name: "Traits" }).click()
  await slider(page, "Laughs when she is cornered").waitFor()
  await page.keyboard.press("Control+\\")
  assert(!(await page.locator(".st-sides").isVisible()))
  await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: "Looks" }).click()
  await page.getByText("Her father’s raincoat").waitFor()
  await page.setViewportSize({ width: 1000, height: 420 })
  for (const at of ["#/character/s1/-/mara", "#/asset/s1/-/a-kettle", "#/season/s1", "#/season/s1/-/-/story"]) {
    await page.goto("about:blank")
    await page.goto(`${home}${at}`)
    await tabs.waitFor()
    assert.equal(await page.locator(".st-within, .st-bar").count(), 0, `${at} has one row above it`)
    const before = await centre(tabs)
    await until(`${at} scrolls under its tabs`, () => page.locator(".st-place:not([hidden])").evaluate((node) => (node.scrollTop = 200) && node.scrollTop > 40))
    assert.deepEqual(await centre(tabs), before)
  }
})

inStudio("a place carries its season and episode over", "", async (page) => {
  await choose(page, "Page", "Characters")
  assert.equal(await page.getByRole("row").count(), 6)
  await choose(page, "Episode", "2  The logbook")
  assert.equal(await page.getByRole("row").count(), 4)
  await choose(page, "Season", "All seasons")
  assert.equal(await page.getByRole("row").count(), 6)
})

inStudio("the inbox's input stays at the bottom, with what was added in view", "#/inbox", async (page) => {
  const box = page.getByRole("textbox", { name: "Add to the inbox" })
  const place = page.locator(".st-place:not([hidden])")
  const floating = page.locator(".cr-floating-box")
  const gap = async () => {
    const [outer, inner] = [await centre(place), await centre(floating)]
    return Math.round(outer.y + outer.height - inner.y - inner.height)
  }
  await until("the input rests at the bottom", async () => (await gap()) === 16)
  for (let i = 1; i <= 16; i++) {
    await box.fill(`Note number ${i}`)
    await box.press("Enter")
  }
  await place.evaluate((node) => node.scrollTo({ top: node.scrollHeight }))
  assert(await place.evaluate((node) => node.scrollTop > 0), "the list scrolls")
  await until("the input rests at the bottom", async () => (await gap()) === 16)
  const last = await centre(page.locator(".st-inbox .cr-row").last())
  assert(last.y + last.height <= (await centre(floating)).y, "the last row clears the input")
  await box.fill("The newest one")
  await box.press("Enter")
  await until("the list goes back to the top", () => place.evaluate((node) => node.scrollTop === 0))
  assert.equal(await page.locator(".st-inbox .cr-row").first().locator(".cr-row-name").innerText(), "The newest one")
}, { width: 1440, height: 700 })

const written = (page) => page.locator(".st-place:not([hidden]) .cr-block").evaluateAll((all) => all.map((one) => `${{ head: "# ", said: `${one.querySelector(".cr-person")?.textContent}: `, text: "", ask: "@nessa " }[one.dataset.kind]}${one.querySelector(".cr-block-text").textContent}`))
const reads = async (page, wanted) => {
  let now
  await until(`the page ends with ${wanted.join(" / ")}`, async () => (now = await written(page)).slice(-wanted.length).join("\n") === wanted.join("\n")).catch((error) => { throw new Error(`${error.message}, not ${now.slice(-wanted.length).join(" / ")}`) })
}
const heads = '.st-place:not([hidden]) .cr-block[data-kind="head"]'

inStudio("the script's box waits at the side until it is asked for", "#/script/s1/e3", async (page) => {
  const box = page.getByRole("textbox", { name: "What happens next" })
  const open = button(page, "What happens next")
  const place = page.locator(".st-place:not([hidden])")
  const tall = () => place.evaluate((node) => node.scrollHeight)
  await open.waitFor()
  assert.equal(await box.count(), 0)
  const before = await tall()
  const [outer, icon] = [await centre(place), await centre(open)]
  assert(outer.x + outer.width - icon.x - icon.width < 24, "it sits at the side")
  await open.click()
  assert(await box.evaluate((node) => node === document.activeElement), "it is ready to type in")
  assert.equal(await tall(), before, "nothing on the page moves")
  await place.hover({ position: { x: 300, y: 200 } })
  await page.waitForTimeout(700)
  await page.mouse.wheel(0, 240)
  await open.waitFor()
  await open.click()
  await box.fill("The light goes out.")
  await place.hover({ position: { x: 300, y: 200 } })
  await page.waitForTimeout(700)
  await page.mouse.wheel(0, 240)
  await page.waitForTimeout(200)
  assert.equal(await box.inputValue(), "The light goes out.", "it stays while it holds words")
  const scenes = await page.locator(heads).count()
  await box.press("Enter")
  await until("the scene is added", async () => (await page.locator(heads).count()) === scenes + 1)
}, { width: 1440, height: 600 })

inStudio("a box nobody uses tucks itself away", "#/inbox", async (page) => {
  await page.getByRole("textbox", { name: "Add to the inbox" }).waitFor()
  await button(page, "Add to the inbox").waitFor({ timeout: 20000 })
})

const field = (page, name) => page.getByRole("textbox", { name, exact: true })
const has = (page, name, value) => until(`${name} says ${value}`, async () => (await field(page, name).inputValue()) === value)

const type = async (page, ...lines) => {
  for (const [i, line] of lines.entries()) {
    if (i) await page.keyboard.press("Enter")
    await page.keyboard.type(line)
  }
}
const paste = (page, text) => page.evaluate((text) => {
  const data = new DataTransfer()
  data.setData("text/plain", text)
  document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))
}, text)
const scenesList = (page) => page.getByRole("navigation", { name: /^(Scenes|Episodes)$/ })
const more = async (page, name) => {
  await button(page, "More").click()
  await page.getByRole("menuitem", { name, exact: typeof name === "string" }).click()
}
const newScene = (page) => page.getByRole("complementary").getByRole("button", { name: "New scene", exact: true }).click()

inStudio("a scene is written on the page, with only the keyboard after the first click", "#/script/s1/e3", async (page) => {
  await newScene(page)
  await type(page, "Lighthouse stairs", "The lamp is off.", "Feet on iron", "June: It was me.", "Mara: I know.", "Dave: Who is up there?")
  await page.keyboard.press("Enter")
  await reads(page, ["# Lighthouse stairs", "The lamp is off.", "Feet on iron", "June: It was me.", "Mara: I know.", "Dave: Who is up there?", "Mara: "])
  await page.keyboard.press("Enter")
  await page.keyboard.type("Nobody moves.")
  await reads(page, ["Dave: Who is up there?", "Nobody moves."])
  await scenesList(page).getByRole("button", { name: /^5\s+Lighthouse stairs/ }).waitFor()
  await type(page, "", "int. The harbour office")
  await scenesList(page).getByRole("button", { name: /^6\s+The harbour office/ }).waitFor()
  await button(page, "Open scene 5").click()
  await inScene(page).getByText("Lighthouse stairs").first().waitFor()
  assert.equal(await inScene(page).locator(".cr-clip").filter({ hasText: "Dave" }).count(), 1)
})

inStudio("words are never lost: undo brings back what was typed, and the caret with it", "#/script/s1/e3", async (page) => {
  const before = await written(page)
  await page.getByText("Mara takes it in").click()
  await page.keyboard.press("End")
  await type(page, " slowly", "Then she laughs.")
  const after = await written(page)
  assert.equal(after.length, before.length + 1)
  await page.keyboard.press("Control+z")
  await until("the last line goes first", async () => (await written(page)).length === before.length)
  assert((await written(page)).includes("Mara takes it in slowly"))
  await page.keyboard.press("Control+z")
  await until("then the words before it", async () => (await written(page)).join() === before.join())
  await page.keyboard.press("Control+Shift+z")
  await page.keyboard.press("Control+Shift+z")
  await until("and both come back", async () => (await written(page)).join() === after.join())
  await page.keyboard.type("!")
  assert((await written(page)).includes("Then she laughs.!"), "the caret is where the words are")
})

inStudio("@ offers the people, and someone new", "#/script/s1/e3", async (page) => {
  await newScene(page)
  await type(page, "Stairs", "Cold.", "@id")
  await page.getByRole("option", { name: /Idris Kole/ }).waitFor()
  await page.keyboard.press("Enter")
  await type(page, "Stop.", "", "@Petra")
  await page.getByRole("option", { name: /Petra/ }).click()
  await page.keyboard.type("No.")
  await reads(page, ["Cold.", "Idris: Stop.", "Petra: No."])
  await page.getByRole("complementary", { name: "Sidebar" }).getByRole("button", { name: "Characters" }).click()
  await page.getByRole("button", { name: "Petra" }).waitFor()
})

inStudio("a whole script is pasted onto the page, with the people in it", "#/script/s1/e3", async (page) => {
  const before = await written(page)
  await page.getByText("Mara turns to look").click()
  await page.keyboard.press("End")
  await paste(page, "INT. RADIO ROOM - NIGHT\n\nIdris waits.\n\nIDRIS\nHarbour, go ahead.\n\nPETRA (V.O.)\nIs she there?\n\nEXT. PIER - DAWN\n\nNobody.")
  await reads(page, ["# Radio room", "Night.", "Idris waits.", "Idris: Harbour, go ahead.", "Petra: Is she there?", "# Pier", "Dawn.", "Nobody."])
  await more(page, /^Undo script/)
  await until("one undo takes it all back", async () => (await written(page)).join() === before.join())
})

inStudio("a file opens onto the page, and the page saves as text", "#/script/s1/e1", async (page) => {
  await page.locator(".st-place:not([hidden]) input[type=file]").setInputFiles({ name: "night.txt", mimeType: "text/plain", buffer: Buffer.from("1. The far pier\nMara: Hello?") })
  await reads(page, ["# The far pier", "Mara: Hello?"])
  await button(page, "More").click()
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Save as text" }).click()])
  assert.equal(file.suggestedFilename(), "Slack water.txt")
  assert((await readFile(await file.path(), "utf8")).endsWith("# The far pier\n\nMara: Hello?"))
})

inStudio("words are set aside beside the page, and come back", "#/script/s1/e3", async (page) => {
  const before = await written(page)
  await page.getByText("Mara takes it in").click({ clickCount: 3 })
  await button(page.getByRole("toolbar", { name: "Selection" }), "Set aside").click()
  const beside = page.getByRole("complementary", { name: "Beside the page" })
  await beside.getByText("Mara takes it in").waitFor()
  assert.deepEqual(await written(page), before.filter((one) => one !== "Mara takes it in"))
  await page.getByText("Nobody has said sorry").click()
  await page.keyboard.press("End")
  await page.keyboard.press("Enter")
  await beside.getByRole("button", { name: "Put back" }).click()
  await until("it is back on the page", async () => (await written(page)).some((one, i, all) => one === "Mara takes it in" && all[i - 1].includes("Nobody has said sorry")))
  assert.equal(await beside.getByRole("button", { name: "Put back" }).count(), 0)
})

inStudio("a scene is dragged to another place, or moved with the keys, with its words and pictures", "#/script/s1/e3", async (page) => {
  const names = () => page.locator(`${heads} .cr-block-text`).allInnerTexts()
  const rows = scenesList(page).locator(".cr-side-row")
  await rows.nth(3).dragTo(rows.nth(0), { targetPosition: { x: 40, y: 3 } })
  await until("it is first", async () => (await names()).join() === "On the water,Boathouse kitchen,The pier,Radio room")
  assert.equal((await written(page))[1], "First sun. Nobody has said sorry. Then the light moves.")
  await rows.nth(0).getByRole("button", { name: /On the water/ }).first().press("Alt+ArrowDown")
  await until("it is second", async () => (await names()).join() === "Boathouse kitchen,On the water,The pier,Radio room")
  await rows.nth(1).hover()
  await button(page, /^Set aside 2\s+On the water/).click()
  await until("it is off the page", async () => (await names()).length === 3)
  await more(page, "Set aside")
  await page.getByRole("complementary", { name: "Beside the page" }).getByText("First sun.").waitFor()
})

inStudio("nothing stands above a page to write on, and what does stand around it leaves while writing", "#/script/s1/e3", async (page) => {
  const title = field(page, "Title")
  const plain = "rgba(0, 0, 0, 0)"
  await title.hover()
  assert.equal(await title.evaluate((node) => getComputedStyle(node).backgroundColor), plain)
  await title.click()
  assert.equal(await title.evaluate((node) => getComputedStyle(node).backgroundColor), plain)
  assert.equal(await page.locator(".st-place:not([hidden])").evaluate((node) => node.getBoundingClientRect().top - node.closest(".st-main").getBoundingClientRect().top), 0)
  const top = page.locator(".st-top")
  const seen = () => top.evaluate((node) => Number(getComputedStyle(node).opacity))
  await page.getByText("Mara takes it in").click()
  await page.keyboard.type("x")
  await until("the tabs leave", async () => (await seen()) === 0)
  await page.mouse.move(500, 300)
  await until("and come back", async () => (await seen()) === 1)
})

inStudio("a click below the last words goes on writing, and # starts a scene", "#/script/s1/e3", async (page) => {
  const before = await written(page)
  assert.equal(await page.locator(".st-sheet").getByRole("button", { name: "New scene" }).count(), 0)
  await page.locator(".st-foot").scrollIntoViewIfNeeded()
  const last = await centre(page.locator(".cr-block").last())
  for (let i = 0; i < 2; i++) await page.mouse.click(last.cx, last.y + last.height + 24)
  assert.equal(await page.locator(".cr-block").count(), before.length + 1)
  await type(page, "She waits.", "# The harbour office", "Closed.")
  assert.deepEqual(await written(page), [...before, "She waits.", "# The harbour office", "Closed."])
})

const askHere = async (page, question) => {
  await page.getByText("Mara takes it in").click()
  await page.keyboard.press("End")
  await page.keyboard.press("Enter")
  await page.keyboard.type(`@nessa ${question}`)
  await page.keyboard.press("Enter")
  await page.locator(".cr-option").nth(2).waitFor()
}

inStudio("@nessa offers a few options, and the one chosen takes the question's place", "#/script/s1/e3", async (page) => {
  const before = await written(page)
  const count = await page.locator(".st-words").innerText()
  await askHere(page, "what happens?")
  assert.equal(await page.locator(".st-words").innerText(), count, "a question is not counted as the script")
  const colour = (target) => target.evaluate((node) => getComputedStyle(node).color)
  const ours = await colour(page.locator(".cr-block-text").first())
  for (const option of await page.locator(".cr-option-text").all()) assert.notEqual(await colour(option), ours, "an option does not look like the script")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Enter")
  assert.equal(await colour(page.locator(".cr-block-text").filter({ hasText: "The phone rings" })), ours, "a taken option does")
  const at = before.indexOf("Mara takes it in") + 1
  const after = await written(page)
  assert.deepEqual(after, [...before.slice(0, at), "The phone rings, and nobody moves.", "Mara: Leave it.", ...before.slice(at)])
  await page.keyboard.press("Control+z")
  await until("undo brings the question back, with its options", async () => (await written(page))[at] === "@nessa what happens?" && (await page.locator(".cr-option").count()) === 3)
  const first = await page.locator(".cr-option").first().innerText()
  await button(page, "Show others").click()
  await until("others are offered", async () => (await page.locator(".cr-option").count()) === 3 && (await page.locator(".cr-option").first().innerText()) !== first)
  await button(page, "Never mind").click()
  assert.deepEqual((await written(page)).filter(Boolean), before)
  await choose(page, "Page", "Edit")
  assert.equal(await page.getByText("@nessa").count(), 0)
})

inStudio("the name is kept for Nessa, and a question stays while other things are written", "#/script/s1/e3", async (page) => {
  await page.getByText("Mara takes it in").click()
  await page.keyboard.press("End")
  await type(page, "", "@ne")
  await page.getByRole("option", { name: /^Nessa/ }).waitFor()
  assert.equal(await page.getByRole("option").count(), 1)
  await page.keyboard.press("Enter")
  await page.keyboard.type("a line for Idris")
  await page.keyboard.press("Enter")
  await page.keyboard.press("Enter")
  await page.keyboard.type("Nessa: I am not a character.")
  await page.locator(".cr-option").nth(2).waitFor()
  assert.match(await page.locator(".cr-option").first().innerText(), /^Idris/)
  const now = await written(page)
  assert.equal(now[now.indexOf("@nessa a line for Idris") + 1], "Nessa: I am not a character.")
  await page.getByRole("complementary", { name: "Sidebar" }).getByRole("button", { name: "Characters" }).click()
  await page.getByRole("heading", { name: "Characters" }).waitFor()
  assert.equal(await page.getByRole("button", { name: "Nessa", exact: true }).count(), 0)
})

inStudio("what is set aside is all in one place, by episode, and goes back from there", "#/script/s1/e3", async (page) => {
  await askHere(page, "where are they?")
  const option = page.locator(".cr-option").first()
  const words = await option.locator(".cr-option-text").innerText()
  await option.hover()
  await option.getByRole("button", { name: "Set aside" }).click()
  await option.getByRole("button", { name: "Already set aside" }).waitFor()
  await page.getByRole("complementary", { name: "Sidebar" }).getByRole("button", { name: "Season 1" }).click()
  await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: "Story" }).click()
  await page.getByText("The light goes out.").click({ clickCount: 3 })
  await button(page.getByRole("toolbar", { name: "Selection" }), "Set aside").click()
  await button(page, "See all").click()
  const groups = page.locator(".st-aside section")
  await until("both are there", async () => (await groups.locator("h2 button").allInnerTexts()).join() === "The wrong light,Story")
  await choose(page, "Season", "Season 1")
  await choose(page, "Episode", "3  The wrong light")
  await until("only that episode", async () => (await groups.count()) === 1)
  await groups.getByText(words).hover()
  await button(page, "Put back").click()
  await reads(page, [words])
  await button(page, "Back").click()
  await page.getByText("Nothing from this episode.").waitFor()
})

inStudio("only the page is left when asked, and the line being written stays near the middle", "#/script/s1/e3", async (page) => {
  await newScene(page)
  await page.keyboard.press("Control+.")
  await until("everything else is gone", async () => (await page.locator(".st-top, .st-within, .st-nav").evaluateAll((all) => all.filter((one) => one.checkVisibility({ visibilityProperty: true })).length)) === 0)
  await type(page, "Stairs", ...Array.from({ length: 14 }, (_, i) => `Step ${i + 1}.`))
  const at = await page.locator(".cr-block").last().boundingBox()
  assert(at.y > 250 && at.y < 520, `the line is at ${at.y}`)
  await page.keyboard.press("Escape")
  await page.locator(".st-top").waitFor()
  await reads(page, ["Step 14."])
})

inStudio("writing keeps up in a long script", "#/script/s1/e3", async (page) => {
  await page.getByText("Mara turns to look").click()
  await page.keyboard.press("End")
  await paste(page, Array.from({ length: 40 }, (_, i) => `${i + 5}. Place ${i}\nIt is late.\n\nMara: Line ${i}.\n\nJune: Answer ${i}.`).join("\n\n"))
  await until("it is all there", async () => (await page.locator(heads).count()) === 44)
  const slow = await page.evaluate(async () => {
    const times = []
    for (let i = 0; i < 30; i++) {
      const from = performance.now()
      document.execCommand("insertText", false, "a")
      await new Promise((done) => setTimeout(done))
      times.push(performance.now() - from)
    }
    return times.sort((a, b) => a - b)[15]
  })
  assert(slow < 50, `a letter takes ${slow} ms`)
})

inStudio("a line says who is talking, with a face, and can go to someone else", "#/script/s1/e3", async (page) => {
  const said = page.locator('.cr-block[data-kind="said"]').first()
  await until("the face is drawn", async () => (await said.locator(".cr-avatar img").count()) === 1)
  await said.locator(".cr-person").hover()
  const card = page.locator(".cr-person-card")
  await card.getByText("Mara Voss").waitFor()
  await until("the card has a face", async () => (await card.locator("img").count()) === 1)
  assert((await centre(card.locator(".cr-avatar"))).cy < (await centre(card.getByText("Mara Voss"))).cy, "the details are below the face")
  await page.mouse.move(700, 20)
  await until("the card goes away", async () => (await card.count()) === 0)
  await said.getByRole("button", { name: "Said by Mara Voss" }).click()
  await page.getByRole("menuitem", { name: "June Voss" }).click()
  await until("June says it", async () => (await written(page)).includes("June: You wrote it down. You always write it down."))
})

inStudio("a season is written on one page", "#/season/s1/-/-/story", async (page) => {
  const [first] = await written(page)
  await page.getByText(first).click()
  await page.keyboard.press("Control+Home")
  await page.keyboard.press("End")
  await page.keyboard.press("Control+End")
  await more(page, "New episode")
  await type(page, "The hearing", "Everyone has to say it.", "June stands up.", "Bram sits down.")
  await reads(page, ["# The hearing", "Everyone has to say it.", "June stands up.", "Bram sits down."])
  await more(page, "Episodes")
  await scenesList(page).getByRole("button", { name: /^7\s+The hearing/ }).waitFor()
  await button(page, "Open the script of episode 7").click()
  await more(page, "Plan")
  await has(page, "Goal", "Everyone has to say it.")
  await has(page, "What happens, 2", "Bram sits down.")
  await button(page, "Draft it from the plan").click()
  await until("each thing that happens is a scene", async () => (await page.locator(heads).count()) === 2)
})

inStudio("an episode taken off the page keeps its scenes until it is put back", "#/season/s1/-/-/story", async (page) => {
  const all = await written(page)
  await page.locator(`${heads} .cr-block-text`).nth(2).click()
  await page.keyboard.press("Home")
  await page.keyboard.press("Backspace")
  await until("it is no longer an episode", async () => (await page.locator(heads).count()) === all.filter((one) => one.startsWith("# ")).length - 1)
  await more(page, "Set aside")
  const beside = page.getByRole("complementary", { name: "Beside the page" })
  await beside.getByText("The wrong light and its 4 scenes").waitFor()
  await beside.getByRole("button", { name: "Put back" }).click()
  await until("it is last", async () => (await page.locator(`${heads} .cr-block-text`).last().innerText()) === "The wrong light")
  await button(page, "Open the script of episode 6").click()
  await until("its scenes are there", async () => (await page.locator(heads).count()) === 4)
})

inStudio("a new season opens ready to write, and undo takes it away", "#/inbox", async (page) => {
  await button(page, "New season").click()
  await has(page, "Name of the season", "Season 3")
  await field(page, "Story").click()
  await page.keyboard.type("Ten years later.")
  await field(page, "Name of the season").click()
  for (const name of [/^Undo story/, /^Undo new season/]) await more(page, name)
  await until("a season that exists is shown", async () => (await field(page, "Name of the season").inputValue()) !== "Season 3")
})

inStudio("back and forward follow what was seen, in each tab", "#/inbox", async (page) => {
  const back = button(page, "Back")
  const forward = button(page, "Forward")
  assert(await back.isDisabled())
  await page.getByRole("complementary", { name: "Sidebar" }).getByRole("button", { name: "Characters" }).click()
  await page.getByRole("button", { name: "Idris Kole" }).click()
  await page.getByRole("tab", { name: "Idris Kole" }).waitFor()
  await back.click()
  await page.getByRole("tab", { name: "Characters" }).waitFor()
  await page.keyboard.press("Control+[")
  await page.getByRole("tab", { name: "Inbox" }).waitFor()
  assert(await back.isDisabled())
  await page.keyboard.press("Control+]")
  await forward.click()
  await page.getByRole("tab", { name: "Idris Kole" }).waitFor()
  assert(await forward.isDisabled())
  await button(page, "New tab").click()
  assert(await back.isDisabled(), "a new tab has nowhere to go back to")
})

inStudio("going back returns to the same spot on the page", "#/script/s1/e3", async (page) => {
  const place = page.locator(".st-place:not([hidden])")
  await place.hover()
  await page.mouse.wheel(0, 700)
  await until("it scrolls", async () => (await place.evaluate((node) => node.scrollTop)) >= 600)
  const at = await place.evaluate((node) => node.scrollTop)
  await page.getByRole("complementary", { name: "Sidebar" }).getByRole("button", { name: "Characters" }).click()
  assert.equal(await place.evaluate((node) => node.scrollTop), 0)
  await button(page, "Back").click()
  await until("it is where it was", async () => Math.abs((await place.evaluate((node) => node.scrollTop)) - at) < 2)
}, { width: 1440, height: 600 })

inStudio("the sidebar runs the full height, and the tabs slide over for it", "#/inbox", async (page) => {
  const side = page.locator(".st-side")
  const tab = page.getByRole("tab", { name: "Inbox" })
  const toggle = async () => (await centre(button(page, /sidebar$/))).x
  const [open, wide, at] = [await centre(side), await centre(tab), await toggle()]
  assert.equal(open.y, 0)
  assert.equal(open.height, 900)
  assert(wide.x >= open.x + open.width, "the tabs start after it")
  await button(page, "Hide sidebar").click()
  await until("the tabs move left", async () => (await centre(tab)).x < wide.x - 60)
  assert.equal(await toggle(), at, "the button stays under the pointer")
  await until("it is gone", async () => !(await side.isVisible()))
  await button(page, "Show sidebar").click()
  await until("the tabs are back", async () => (await centre(tab)).x === wide.x)
})

inStudio("a scene is added from the list while editing", "#/edit/s1/e3", async (page) => {
  await page.getByRole("group", { name: "Scenes" }).getByRole("button", { name: "New scene", exact: true }).click()
  await inScene(page).getByText("New scene").first().waitFor()
  await inScene(page).getByText("5A").first().waitFor()
})

for (const width of [833, 1000]) {
  inStudio(`panels stand beside the page at ${width}`, "#/character/s1/e3/mara", async (page) => {
    const main = page.locator(".st-main")
    const clear = async (panel) => {
      const [one, two] = [await centre(page.locator(panel)), await centre(main)]
      assert(one.x + one.width <= two.x || two.x + two.width <= one.x, `${panel} leaves the page clear`)
      assert(two.width >= 400, "the page keeps enough room")
    }
    await clear(".st-sides")
    await button(page, "Agent").click()
    await clear(".st-agent")
    await button(page, "Close").last().click()
    await clear(".st-sides")
  }, { width, height: 685 })
}

inStudio("on a phone a panel takes the page's place, and picking something gives it back", "#/inbox", async (page) => {
  await button(page, "Show sidebar").click()
  assert.equal(await page.locator(".st-main").isVisible(), false)
  await page.getByRole("button", { name: "Characters" }).click()
  await page.getByRole("heading", { name: "Characters" }).waitFor()
  assert(!(await page.locator(".st-sides").isVisible()))
}, { width: 400, height: 760 })

for (const [width, height] of [[833, 685], [660, 600]]) {
  inStudio(`a scene keeps its picture, with chat beside it, at ${width}`, "#/edit/s1/e3/e3s3", async (page) => {
    const [picture, side] = [await centre(page.locator(".st-scene-view canvas")), await centre(page.locator(".st-scene-side"))]
    assert(picture.height >= 140, `the picture is ${picture.height} tall`)
    assert(side.x >= picture.x + picture.width - 1, "chat is on the right")
  }, { width, height })
}

inStudio("the episode's picture is whole when the window is narrow", "", async (page) => {
  for (const name of ["Show sidebar", "Agent"]) {
    await button(page, name).click()
    const [view, picture] = [await centre(page.locator(".st-view")), await centre(page.locator(".st-view canvas"))]
    assert(picture.y >= view.y && picture.y + picture.height <= view.y + view.height, `with ${name}`)
    assert(view.y >= (await centre(page.locator(".st-edit"))).y - 1, `with ${name}`)
  }
}, { width: 833, height: 685 })

const sceneLanes = (page) => page.locator(".st-scene-time .cr-timeline")
const zoomIn = async (page) => {
  await button(page, "Zoom in").click({ clickCount: 3 })
  await until("the timeline is wider than its window", () => sceneLanes(page).evaluate((node) => node.scrollWidth > node.clientWidth * 1.5))
}

inStudio("a scene's timeline shows every row, and any scroll moves along it", "#/edit/s1/e3/e3s1", async (page) => {
  const lanes = sceneLanes(page)
  const spare = await lanes.evaluate((node) => [node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight])
  assert.deepEqual(spare, [0, 0])
  const [time, picture, side] = [await centre(page.locator(".st-scene-time")), await centre(page.locator(".st-scene-main")), await centre(page.locator(".st-scene-side"))]
  assert(time.width >= picture.width + side.width - 1, "it runs under the picture and the panel")
  assert(side.y + side.height <= time.y + 1, "the panel ends where the timeline starts")
  await zoomIn(page)
  await lanes.hover()
  const left = () => lanes.evaluate((node) => node.scrollLeft)
  for (const [x, y] of [[0, 120], [120, 0], [120, 40]]) {
    const before = await left()
    await page.mouse.wheel(x, y)
    await until(`a scroll of ${x}, ${y} moves it`, async () => (await left()) >= before + 100)
  }
  await page.mouse.wheel(0, -2000)
  await until("it scrolls back", async () => (await left()) === 0)
}, { width: 833, height: 685 })

inStudio("the scene's timeline can be made shorter, and then scrolls down", "#/edit/s1/e3/e3s1", async (page) => {
  const lanes = sceneLanes(page)
  const before = await centre(lanes)
  const divider = await centre(page.getByRole("separator", { name: "Timeline height" }))
  await page.mouse.move(divider.x + divider.width / 2, divider.y + divider.height / 2)
  await page.mouse.down()
  await page.mouse.move(divider.x + divider.width / 2, divider.y + 80, { steps: 4 })
  await page.mouse.up()
  await until("it is shorter", async () => (await centre(lanes)).height <= before.height - 60)
  await lanes.hover()
  await page.mouse.wheel(0, 300)
  await until("the last row is in view", () => lanes.evaluate((node) => node.scrollTop > 0 && node.scrollTop + node.clientHeight >= node.scrollHeight - 1))
}, { width: 833, height: 685 })

inStudio("sounds have their own tab: hear one, find one, add it where the playhead is", "#/edit/s1/e3/e3s1", async (page) => {
  const list = page.getByRole("list", { name: "Sounds" })
  const clip = (name) => inScene(page).locator(`.cr-clip[aria-label="${name}"]`)
  const height = () => page.locator(".st-scene-time").evaluate((node) => node.offsetHeight)
  const before = await height()
  const rows = await page.locator(".st-scene-time .cr-track-header").count()
  await page.getByRole("tab", { name: "Sounds" }).click()
  assert.equal(await sceneLanes(page).isVisible(), false)
  assert.equal(await height(), before)
  await button(page, "Hear Rain").click()
  await button(page, "Stop Rain").click()
  await button(page, "Hear Rain").waitFor()
  await page.keyboard.press("Delete")
  await choose(page, "Kind of sound", "Boats")
  assert.equal(await list.getByRole("listitem").count(), 4)
  await choose(page, "Kind of sound", "All")
  await page.getByLabel("Find or describe a sound").fill("wind")
  assert.equal(await list.getByRole("listitem").count(), 1)
  await button(page, "Add Wind").click()
  await page.getByRole("heading", { name: "Wind" }).waitFor()
  await clip("Wind").waitFor()
  assert.equal(await inScene(page).locator(".cr-band").count(), 3)
  assert.equal(await page.locator(".st-scene-time .cr-track-header").count(), rows + 1)
}, { width: 833, height: 685 })

inStudio("a sound that is not there can be made, and each one gets a place of its own", "#/edit/s1/e3/e3s1", async (page) => {
  const add = async (words, name) => {
    await page.getByRole("tab", { name: "Sounds" }).click()
    await page.getByLabel("Find or describe a sound").fill(words)
    await button(page, name).click()
  }
  const clip = (name) => inScene(page).locator(`.cr-clip[aria-label="${name}"]`)
  const kettle = (await centre(clip("Kettle ticking"))).y - (await centre(clip("Waves outside"))).y
  await add("rain on tin", "Make “rain on tin”")
  await add("fire", "Add Fire")
  await add("drone", "Add Drone")
  const places = []
  for (const name of ["Waves outside", "Kettle ticking", "Rain on tin", "Fire"]) places.push(Math.round((await centre(clip(name))).y))
  assert.equal(new Set(places).size, 4)
  assert.equal(places[1] - places[0], Math.round(kettle))
  await inScene(page).getByText("Music 2").waitFor()
  await button(page, "Undo sound").click()
  await until("undo takes it away", async () => (await clip("Drone").count()) === 0)
}, { width: 833, height: 685 })

inStudio("scrolling away while a scene plays stays where it was put", "#/edit/s1/e3/e3s1", async (page) => {
  await zoomIn(page)
  const lanes = sceneLanes(page)
  await page.locator(".st-scene").getByRole("button", { name: "Play", exact: true }).click()
  await lanes.hover()
  await page.mouse.wheel(0, 1500)
  await until("it has scrolled", () => lanes.evaluate((node) => node.scrollLeft > 1000))
  const put = await lanes.evaluate((node) => node.scrollLeft)
  await page.waitForTimeout(400)
  assert.equal(await lanes.evaluate((node) => node.scrollLeft), put)
}, { width: 833, height: 685 })

inStudio("everything in the scene's panel shares one left and one right edge", "#/edit/s1/e3/e3s1", async (page) => {
  const side = page.locator(".st-scene-side")
  const edges = async (selector) => side.locator(selector).evaluateAll((nodes) => nodes.filter((node) => node.offsetParent).map((node) => node.getBoundingClientRect()).map(({ left, right }) => [Math.round(left), Math.round(right)]))
  await side.getByRole("tab", { name: "Edit", exact: true }).click()
  const [[left, right]] = await edges(".st-icon-tabs")
  assert.equal((await edges(".cr-tab"))[0][0], left)
  for (const name of ["Shot", "Camera", "Light and look"]) {
    await side.getByRole("tab", { name, exact: true }).click()
    const rows = await edges(".cr-property")
    assert(rows.length >= 4, name)
    for (const row of rows) assert.deepEqual(row, [left, right], name)
    const fields = await edges(".cr-property-value > :last-child:not(.st-budget)")
    for (const field of fields) assert.equal(field[1], right, name)
    const starts = await edges(".cr-property-value > :first-child")
    assert.equal(new Set(starts.map(([start]) => start)).size, 1, `${name} values start together`)
  }
  assert.deepEqual(await edges(".st-wide"), [[left, right]])
}, { width: 833, height: 685 })

inStudio("a new series starts from a sentence", "#/inbox", async (page) => {
  await button(page, "Slack Tide").click()
  assert.equal(await page.locator('[role="menuitem"][aria-disabled="true"]').count(), 0)
  await page.getByRole("menuitem", { name: "New series" }).click()
  await send(page, "What the series is about", "Two brothers run a night train")
  await send(page, "What happens next", "The train stops at a pier. Nobody gets off.")
  await until("there are two scenes", async () => (await page.locator(heads).count()) === 2)
})

inStudio("a name shows a card on hover, and opens the person with command and click", "", async (page) => {
  const mara = page.locator(".st-who").getByRole("button", { name: "Mara" })
  await mara.hover()
  await page.getByText("Salvage diver, 34").waitFor()
  await mara.click({ modifiers: ["Control"] })
  await page.getByRole("heading", { name: "Mara Voss", level: 1 }).waitFor()
  assert.equal(await page.getByRole("tab").count(), 3)
})

const lit = ".st-did button, .cr-row:not(.cr-row-head), .cr-side-item, .cr-scene, .cr-shot, .cr-writing, .st-version, .cr-sounds li, .st-project, .st-kept, .cr-option, .cr-media[data-view='row']"
const cramped = (page) => page.evaluate((selector) => [...document.querySelectorAll(selector)].filter((node) => node.checkVisibility()).flatMap((node) => {
  const box = node.getBoundingClientRect()
  const text = [...node.querySelectorAll("svg, span, b, button")].filter((one) => one.tagName === "svg" || (one.textContent && !one.children.length)).map((one) => one.getBoundingClientRect()).filter(({ width }) => width > 0)
  const problems = []
  if (parseFloat(getComputedStyle(node).borderTopLeftRadius) < 4) problems.push("square")
  if (text.length && Math.min(...text.map(({ left }) => left)) - box.left < 6) problems.push("no room at the left")
  for (let up = node.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).overflowX === "visible") continue
    const edge = up.getBoundingClientRect()
    if (box.left < edge.left - 0.5 || box.right > edge.right + 0.5) problems.push(`cut by ${up.className}`)
    break
  }
  return problems.map((problem) => `${node.className || node.parentElement.className}: ${problem}`)
}), lit)
for (const at of ["", "#/script/s1/e3", "#/season/s1", "#/character/s1/e3/mara", "#/inbox"]) {
  inStudio(`rows that light up are round, padded and whole ${at}`, at, async (page) => {
    await button(page, "Agent").click()
    await page.getByRole("tab", { name: "Done", exact: true }).click()
    await page.locator(".st-did button").first().hover()
    assert.deepEqual([...new Set(await cramped(page))], [])
  }, { width: 1440, height: 850 })
}

inStudio("a sound's versions light up whole", "#/edit/s1/e3/e3s1", async (page) => {
  await page.locator(".st-scene-time .cr-clip").filter({ hasText: "Low strings" }).click()
  await page.getByRole("button", { name: "Make five versions" }).click()
  await page.locator(".st-version").first().hover()
  assert.deepEqual([...new Set(await cramped(page))], [])
  await page.getByRole("tab", { name: "Sounds" }).click()
  assert.deepEqual([...new Set(await cramped(page))], [])
}, { width: 833, height: 685 })

const places = ["", "#/edit/s1/e3/e3s2", "#/script/s1/e3", "#/season/s1", "#/season/s1/-/-/story", "#/character/s1/e3/mara", "#/character/s1/-/june/consistency", "#/asset/s1/-/a-light", "#/inbox"]
for (const width of [1440, 833, 720, 400]) {
  for (const at of places) {
    inStudio(`the studio fits at ${width} ${at}`, at, async (page) => {
      await page.waitForTimeout(250)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      const wide = await page.evaluate(() => [...document.querySelectorAll(".st-main, .st-place:not([hidden]), .st-bar, .st-top, .cr-focus, .cr-focus > header, .st-scene")].filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.className))
      assert.deepEqual(wide, [])
    }, { width, height: 850 })
  }
}

for (const width of [1440, 720, 400]) {
  for (const view of ["", "#components"]) {
    check(`nothing spills sideways at ${width} ${view}`, async (page) => {
      if (view) await page.evaluate((hash) => (location.hash = hash), view)
      await page.waitForTimeout(100)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      if (view) assert(await page.locator(".gl main").evaluate((node) => node.scrollWidth <= node.clientWidth), "the page body")
    }, { width, height: 850 })
  }
}

const run = async ({ name, run, size, at }, i) => {
  const page = await browser.newPage({ viewport: size, colorScheme: "dark" })
  page.setDefaultTimeout(at === "#bench" ? 4000 : 12000)
  const problems = []
  page.on("pageerror", (error) => problems.push(error.message))
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()))
  try {
    await page.goto(home + at)
    await page.locator(at === "#bench" ? ".ed .cr-timeline" : ".cr-root").first().waitFor()
    await run(page)
    assert.deepEqual(problems, [])
    console.log(`ok   ${name}`)
    return true
  } catch (error) {
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 6).join("\n     ")}`)
    if (shots) await page.screenshot({ path: join(shots, `fail-${i}.png`) }).catch(() => {})
    return false
  } finally {
    await page.close()
  }
}
const queue = checks.filter(({ name }) => wanted.some((words) => name.toLowerCase().includes(words))).map((one, i) => [one, i]).filter((_, i) => i % parts === part)
assert(queue.length, "no check has that name")
let failed = 0
const together = (list, pages) => Promise.all(Array.from({ length: pages }, async () => {
  for (let next = list.shift(); next; next = list.shift()) if (!(await run(...next))) failed += 1
}))
await together(queue.filter(([{ at }]) => at === "#bench"), parts > 1 ? 2 : 4)
await together(queue.filter(([{ at }]) => at !== "#bench"), 1)
await browser.close()
server.close()
if (failed) process.exitCode = 1
console.log(failed ? `${failed} failed` : "every interaction works")
