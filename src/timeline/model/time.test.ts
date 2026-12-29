import assert from "node:assert/strict"
import { test } from "node:test"
import { clock, rates, readTimecode, ticks, timecode, toFrames, toSeconds } from "./time.ts"

test("timecode counts in whole frames", () => {
  assert.equal(timecode(0, rates["24"]), "00:00:00:00")
  assert.equal(timecode(24 * 61 + 5, rates["24"]), "00:01:01:05")
  assert.equal(timecode(25 * 3600, rates["25"]), "01:00:00:00")
})

test("29.97 skips two numbers a minute except every tenth", () => {
  assert.equal(timecode(1799, rates["29.97"]), "00:00:59;29")
  assert.equal(timecode(1800, rates["29.97"]), "00:01:00;02")
  assert.equal(timecode(17982, rates["29.97"]), "00:10:00;00")
  assert.equal(timecode(3600, rates["59.94"]), "00:01:00;04")
  assert.equal(timecode(107892, rates["29.97"]), "01:00:00;00")
})

test("every timecode reads back to its own frame", () => {
  for (const rate of Object.values(rates)) {
    for (let frame = 0; frame < 80000; frame += 7) assert.equal(readTimecode(timecode(frame, rate), rate), frame)
  }
})

test("typed timecodes that name no frame are refused", () => {
  for (const text of ["", "abc", "00:00:61:00", "00:00:00:24", "1:2:3:4:5", "-1"]) assert.equal(readTimecode(text, rates["24"]), null)
  assert.equal(readTimecode("00:01:00;00", rates["29.97"]), null)
  assert.equal(readTimecode("2:12", rates["24"]), 60)
})

test("seconds and frames round trip", () => {
  for (const rate of Object.values(rates)) for (let frame = 0; frame < 5000; frame += 1) assert.equal(toFrames(toSeconds(frame, rate), rate), frame)
})

test("ruler labels keep their distance at every zoom", () => {
  for (const rate of Object.values(rates)) {
    for (let zoom = 0.005; zoom < 40; zoom *= 1.3) {
      const shown = ticks(0, 1600 / zoom, zoom, rate)
      const labelled = shown.filter(({ label }) => label !== null)
      assert.ok(shown.length < 260)
      for (let i = 1; i < labelled.length; i += 1) assert.ok((labelled[i]!.frame - labelled[i - 1]!.frame) * zoom >= 84)
      assert.equal(new Set(labelled.map(({ label }) => label)).size, labelled.length)
    }
  }
})

test("clock drops hours until they are needed", () => {
  assert.equal(clock(24 * 65, rates["24"]), "1:05")
  assert.equal(clock(24 * 3605, rates["24"]), "1:00:05")
})
