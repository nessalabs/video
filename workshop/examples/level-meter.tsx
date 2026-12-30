import { LevelMeter } from "../../src/index.ts"

export default () => (
  <div className="gl-meters">
    <LevelMeter label="Narration" levels={[-18, -20]} peaks={[-11, -12]} />
    <LevelMeter label="Music" levels={[-6, -7]} peaks={[-4, -5]} />
    <LevelMeter label="Too loud" levels={[0, -1]} peaks={[0, 0]} />
  </div>
)
