import { useState } from "react"
import { Select } from "../../src/index.ts"

const sizes = [
  { value: "2160", name: "4K", note: "3840 × 2160" },
  { value: "1080", name: "1080p", note: "1920 × 1080" },
  { value: "720", name: "720p", note: "1280 × 720" },
]

export default () => {
  const [size, setSize] = useState("1080")
  return (
    <>
      <Select label="Size" value={size} options={sizes} onChange={setSize} />
      <Select label="Size, bare" look="bare" value={size} options={sizes} onChange={setSize} />
    </>
  )
}
