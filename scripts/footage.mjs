import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { join } from "node:path"

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright")
const out = new URL("../workshop/footage/", import.meta.url).pathname
mkdirSync(out, { recursive: true })
const video = process.argv.includes("--video")
const W = video ? 768 : 960, H = video ? 432 : 540, FRAMES = video ? 192 : 8, STEP = video ? 0.9 / 24 : 0.9

const common = `
precision highp float;
uniform vec2 r; uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 finish(vec3 c,vec2 u){c=c/(c+.72)*1.42;c=pow(c,vec3(.9));c*=1.-.32*dot(u-.5,u-.5)*2.;c+=(h(u*r+t)-.5)*.022;return c;}
`
const shots = {
  dunes: `
float dune(vec2 p){float w=n(p*.18+vec2(0,3.));float a=p.x*.35+w*3.4+p.y*.12;float s=fract(a);float ridge=s<.72?s/.72:(1.-s)/.28;return ridge*ridge*(3.-2.*ridge)*1.25*(.55+.6*n(p*.13))+.25*n(p*.35);}
void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=(gl_FragCoord.xy-.5*r)/r.y;vec3 ro=vec3(t*.5+2.,2.15,t*.25),rd=normalize(vec3(q.x,q.y-.17,1.35));
vec3 sun=normalize(vec3(-.8,.2,.62));vec3 sky=mix(vec3(1.05,.63,.4),vec3(.28,.4,.58),smoothstep(-.02,.42,rd.y));sky+=vec3(1.,.55,.25)*pow(max(dot(rd,sun),0.),9.)*.6;
float d=.1;bool hit=false;for(int i=0;i<150;i++){vec3 p=ro+rd*d;float g=p.y-dune(p.xz);if(g<.002*d){hit=true;break;}d+=g*.32;if(d>46.)break;}
vec3 c=sky;if(hit){vec3 p=ro+rd*d;float e=.012*d*.2+.008;vec3 nn=normalize(vec3(dune(p.xz-vec2(e,0))-dune(p.xz+vec2(e,0)),2.*e,dune(p.xz-vec2(0,e))-dune(p.xz+vec2(0,e))));
nn.xz+=(sin(p.z*42.+n(p.xz*3.)*7.)*.09)*exp(-d*.18);nn=normalize(nn);float l=max(dot(nn,sun),0.);float sh=1.;float k=.06;for(int i=0;i<34;i++){vec3 s=p+sun*k;float g=s.y-dune(s.xz);sh=min(sh,.5+g*7./k);if(sh<0.)break;k+=.08+k*.08;}sh=clamp(sh,0.,1.);
c=vec3(.74,.41,.22)*(l*sh*2.1*vec3(1.15,.82,.55)+vec3(.24,.3,.43)*(.55+.45*nn.y));c=mix(c,sky,1.-exp(-d*d*.0011));}
gl_FragColor=vec4(finish(c,u),1);}`,
  sea: `
float wave(vec2 p){float s=0.,a=.32;float f=.55;for(int i=0;i<9;i++){float an=float(i)*1.87+.4;vec2 d=vec2(cos(an),sin(an)*1.3);s+=a*pow(.5+.5*sin(dot(p,d)*f+t*1.4*sqrt(f)+n(p*f*.4)*2.),1.7);a*=.62;f*=1.75;}return s;}
void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=(gl_FragCoord.xy-.5*r)/r.y;vec3 ro=vec3(0,1.7,t*.6),rd=normalize(vec3(q.x,q.y-.06,1.25));vec3 sun=normalize(vec3(.22,.13,1.));
float cl=fbm(vec2(rd.x/max(rd.y+.09,.03)*.5+t*.05,1./max(rd.y+.09,.03)*.5));vec3 sky=mix(vec3(.93,.77,.66),vec3(.33,.47,.6),smoothstep(0.,.45,rd.y));sky=mix(sky,vec3(.83,.71,.69),smoothstep(.42,.75,cl)*.65);sky+=vec3(1.4,.85,.5)*pow(max(dot(rd,sun),0.),160.)+vec3(.55,.33,.18)*pow(max(dot(rd,sun),0.),10.);
vec3 c=sky;if(rd.y<0.){float d=ro.y/-rd.y;for(int i=0;i<18;i++){vec3 p=ro+rd*d;d+=(p.y-wave(p.xz)*.6)*.7;}vec3 p=ro+rd*d;float e=.01+d*.004;vec3 nn=normalize(vec3(wave(p.xz-vec2(e,0))-wave(p.xz+vec2(e,0)),2.6*e*(1.+d*.05),wave(p.xz-vec2(0,e))-wave(p.xz+vec2(0,e))));
float f=pow(1.-max(dot(nn,-rd),0.),4.);vec3 rf=reflect(rd,nn);vec3 sk=mix(vec3(.85,.68,.57),vec3(.3,.44,.57),smoothstep(0.,.5,rf.y));c=mix(vec3(.02,.1,.13)+vec3(.02,.13,.13)*max(nn.z,0.)+wave(p.xz)*vec3(.015,.05,.05),sk,.05+.85*f);c+=vec3(1.7,1.,.6)*pow(max(dot(rf,sun),0.),90.)*.9;c=mix(c,vec3(.8,.67,.6),1.-exp(-d*d*.0006));}
gl_FragColor=vec4(finish(c,u),1);}`,
  ridges: `
void main(){vec2 u=gl_FragCoord.xy/r;float x=u.x*1.78;vec3 c=mix(vec3(.93,.88,.8),vec3(.5,.63,.7),smoothstep(.45,1.05,u.y));c+=vec3(.5,.34,.16)*exp(-9.*length(vec2(x-1.24,(u.y-.74)*1.1)));
for(int i=0;i<7;i++){float k=float(i);float z=k/6.;float y=.7-z*.62+(fbm(vec2(x*(1.7-z*.55)+k*7.3+t*.035*(1.+z*3.),k*3.1))-.5)*(.42-.1*z);float trees=k>3.?(abs(fract(x*(95.-z*42.)+n(vec2(floor(x*(95.-z*42.)),k))*.4)-.5)*-1.+.5)*(.018+z*.034)*(.4+n(vec2(floor(x*(95.-z*42.)),k*9.))):0.;
float a=smoothstep(y+trees+.0022,y+trees-.0022,u.y);vec3 m=mix(vec3(.63,.7,.72),vec3(.05,.095,.1),pow(z,.8));float mist=smoothstep(y-.3+.1*z,y,u.y);m=mix(mix(m,vec3(.86,.84,.79),.62*(1.-z*.85)),m,mist);c=mix(c,m,a);}
c=mix(c,vec3(.88,.85,.8),.2*fbm(vec2(x*1.6+t*.07,u.y*4.))*smoothstep(.9,.2,u.y));gl_FragColor=vec4(finish(c*.95,u),1);}`,
  night: `
void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=(gl_FragCoord.xy-.5*r)/r.y;vec3 c=mix(vec3(.02,.028,.05),vec3(.06,.055,.075),1.-u.y);
for(int i=0;i<95;i++){float k=float(i);vec2 s=vec2(h(vec2(k,1.3)),h(vec2(k,7.7)));float z=.35+1.7*fract(h(vec2(k,3.1))+t*.02);vec2 p=vec2((s.x-.5)*2.6,(s.y-.5)*.62+.02)/z;p.x*=1.1;float rad=.04+.05/z*(.5+s.y);float d=length((q-p)*vec2(1.,1.02));float disc=smoothstep(rad,rad*.93,d)*(.62+.5*smoothstep(rad*.6,rad,d));float hu=h(vec2(k,9.1));vec3 col=hu<.45?vec3(1.,.55,.2):hu<.7?vec3(1.,.86,.62):hu<.86?vec3(.95,.16,.12):hu<.95?vec3(.25,.75,.68):vec3(.45,.62,1.);c+=col*disc*(.12+.36*h(vec2(k,4.4)));}
float road=smoothstep(-.1,-.5,q.y);c*=1.-.5*road;for(int i=0;i<26;i++){float k=float(i);float x=(h(vec2(k,2.2))-.5)*2.;float w=.02+.05*h(vec2(k,5.));vec3 col=h(vec2(k,6.))<.5?vec3(1.,.5,.2):vec3(.95,.8,.6);c+=col*exp(-pow((q.x-x+(n(vec2(q.y*30.,k+t*.4))-.5)*.05)/w,2.))*road*.16*(.4+n(vec2(q.y*46.,k)));}
gl_FragColor=vec4(finish(c*1.5,u),1);}`,
  clouds: `
void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=(gl_FragCoord.xy-.5*r)/r.y;vec3 rd=normalize(vec3(q.x,q.y+.02,1.2));vec3 sun=normalize(vec3(.62,.3,.7));vec3 sky=mix(vec3(.72,.82,.9),vec3(.12,.29,.53),smoothstep(-.06,.52,rd.y));sky+=vec3(.6,.42,.25)*pow(max(dot(rd,sun),0.),14.);vec3 acc=vec3(0);float tr=1.;
for(int i=0;i<84;i++){float d=1.2+float(i)*.15+h(gl_FragCoord.xy*.013)*.15;vec3 p=vec3(t*.12,0.,t*.2)+rd*d;float base=-.45-p.y;vec3 w=p*vec3(.62,1.05,.62);float f=(fbm(w.xz+vec2(w.y*.8,w.y*.35))+.5*fbm(vec2(w.x+w.z*.4,w.y*2.2)*1.3))*1.12;float de=clamp((f-.62+base*.85)*2.7,0.,1.);if(de>.01){vec3 w2=(p+sun*.34)*vec3(.62,1.05,.62);float f2=(fbm(w2.xz+vec2(w2.y*.8,w2.y*.35))+.5*fbm(vec2(w2.x+w2.z*.4,w2.y*2.2)*1.3))*1.12;float d2=clamp((f2-.62+(-.45-p.y-sun.y*.34)*.85)*2.7,0.,1.);float li=exp(-d2*2.3);vec3 col=mix(vec3(.36,.45,.6),vec3(1.32,1.12,.94),li);col=mix(col,vec3(.72,.82,.9),1.-exp(-d*.055));float a=de*.34;acc+=tr*a*col;tr*=1.-a;if(tr<.02)break;}}
gl_FragColor=vec4(finish(acc+sky*tr,u),1);}`,
}

const work = mkdtempSync(join(tmpdir(), "footage-"))
const browser = await chromium.launch()
await Promise.all(Object.entries(shots).map(async ([name, body]) => {
  const page = await browser.newPage()
  const frames = await page.evaluate(({ source, W, H, FRAMES, STEP }) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H })
    const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true })
    const program = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}"], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(program, "r"), W, H)
    return Array.from({ length: FRAMES }, (_, i) => {
      gl.uniform1f(gl.getUniformLocation(program, "t"), i * STEP + 1)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return canvas.toDataURL("image/jpeg", 0.95)
    })
  }, { source: common + body, W, H, FRAMES, STEP })
  frames.forEach((url, i) => writeFileSync(join(work, `${name}-${i}.jpg`), Buffer.from(url.split(",")[1], "base64")))
  if (video) {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "24", "-i", join(work, `${name}-%d.jpg`), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "25", "-g", "12", "-preset", "slow", "-movflags", "+faststart", join(out, `${name}.mp4`)])
    return
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(work, `${name}-3.jpg`), "-q:v", "4", join(out, `${name}.jpg`)])
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(work, `${name}-%d.jpg`), "-vf", `scale=192:-1,tile=${FRAMES}x1`, "-frames:v", "1", "-q:v", "4", join(out, `${name}-strip.jpg`)])
}))
await browser.close()
