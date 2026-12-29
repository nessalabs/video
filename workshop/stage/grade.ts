import * as T from "three"
import type { Style } from "./types.ts"

const styles: Record<Style, number> = { film: 0, drawn: 1, soft: 2, mono: 3 }

export function makeGrade() {
  const uniforms = {
    picture: { value: null as T.Texture | null },
    depth: { value: null as T.Texture | null },
    size: { value: new T.Vector2(1, 1) },
    reach: { value: new T.Vector2(0.1, 100) },
    focus: { value: 3 },
    warmth: { value: 0 },
    contrast: { value: 0 },
    style: { value: 0 },
    finished: { value: 0 },
    seconds: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      varying vec2 at;
      uniform sampler2D picture, depth;
      uniform vec2 size, reach;
      uniform float focus, warmth, contrast, style, finished, seconds;
      float far(vec2 p) {
        float d = texture2D(depth, p).x * 2.0 - 1.0;
        return 2.0 * reach.x * reach.y / (reach.y + reach.x - d * (reach.y - reach.x));
      }
      vec3 tone(vec3 c) {
        c *= 0.92;
        return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      }
      float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seconds) * 43758.5453); }
      void main() {
        vec2 px = 1.0 / size;
        float here = far(at);
        vec3 c = texture2D(picture, at).rgb;
        float away = finished * clamp(abs(here - focus) / (focus * 1.5) - 0.12, 0.0, 1.0);
        float soften = style > 1.5 && style < 2.5 ? 1.0 : 0.0;
        if (away > 0.01 || soften > 0.5) {
          vec3 sum = c; float weight = 1.0;
          float wide = max(away * 0.0075, soften * 0.0035) * size.x;
          for (int i = 0; i < 18; i++) {
            float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 18.0) * wide;
            vec2 p = at + vec2(cos(a), sin(a)) * r * px;
            float ok = soften > 0.5 || far(p) > here - focus * 0.12 ? 1.0 : 0.0;
            sum += texture2D(picture, p).rgb * ok; weight += ok;
          }
          c = mix(c, sum / weight, soften > 0.5 ? 0.6 : 1.0);
        }
        c = tone(c);
        c = pow(c, vec3(1.0 / 2.2));
        if (style > 0.5 && style < 1.5) {
          float w = max(1.0, size.y / 620.0);
          float line = 0.0;
          vec3 mid = texture2D(picture, at).rgb;
          for (int i = 0; i < 4; i++) {
            vec2 o = (i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1)) * px * w;
            line += max(0.0, far(at + o) - here) / here;
            line += length(texture2D(picture, at + o).rgb - mid) * 0.18 / (0.12 + dot(mid, vec3(0.33)));
          }
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          float steps = floor(l * 6.0 + 0.5) / 6.0;
          c = mix(c, c * (steps + 0.08) / max(l, 0.04), 0.75);
          c = mix(vec3(dot(c, vec3(0.333))), c, 1.12);
          c = mix(c, vec3(0.06, 0.05, 0.07), smoothstep(0.1, 0.42, line) * 0.85);
        }
        c += vec3(0.055, 0.008, -0.06) * warmth;
        c = (c - 0.5) * (1.0 + contrast * 0.55 + finished * 0.07) + 0.5;
        float light = dot(c, vec3(0.299, 0.587, 0.114));
        if (style > 2.5) c = vec3(light);
        else c = mix(vec3(light), c, mix(0.78, 1.06, finished));
        vec2 v = at - 0.5;
        c *= 1.0 - dot(v, v) * mix(0.18, 0.62, finished);
        c += (grain(at * size) - 0.5) * 0.035 * finished;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const scene = new T.Scene()
  scene.add(quad)
  return { uniforms, scene, camera: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), styleOf: (style: Style) => styles[style] }
}
