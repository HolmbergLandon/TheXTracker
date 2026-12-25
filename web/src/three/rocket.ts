// Shapes and surfaces for the Starship scene. One unit is ten metres; sizes follow SpaceX's figures: 124 m tall, 9 m wide.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const R = .45, BOOSTER = 7.2, SHIP = 5.2;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = false, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

/* Stainless steel in welded rings about 1.8 m high: each ring a little different, each weld a fine line */
export function steel(rings: number) {
  const tone = canvas(1024, 1024, x => { for (let i = 0; i < rings; i++) { const y = i * 1024 / rings, h = 1024 / rings; for (let k = 0, at = rnd() * 200; k < 5; k++) { const w = 205, v = 212 + rnd() * 24 | 0; x.fillStyle = `rgb(${v},${v},${v + 3})`; x.fillRect((at + k * w) % 1024, y, w + 1, h + 1); x.fillRect((at + k * w) % 1024 - 1024, y, w + 1, h + 1); } } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,42,48'},${.02 + rnd() * .05})`; const y = rnd() * 1024; x.fillRect(rnd() * 1024, y, 1 + rnd() * 3, 30 + rnd() * 160); } x.fillStyle = 'rgba(90,92,100,.4)'; for (let i = 0; i <= rings; i++) x.fillRect(0, i * 1024 / rings - 1, 1024, 2); }, true);
  const rough = canvas(512, 512, x => { for (let i = 0; i < rings; i++) for (let k = 0; k < 5; k++) { const v = 78 + rnd() * 50 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(k * 103, i * 512 / rings, 104, 512 / rings + 1); } });
  const bump = canvas(1024, 1024, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i <= rings; i++) { const y = i * 1024 / rings, g = x.createLinearGradient(0, y - 4, 0, y + 4); g.addColorStop(0, 'rgba(60,60,60,0)'); g.addColorStop(.5, 'rgba(70,70,70,.8)'); g.addColorStop(1, 'rgba(60,60,60,0)'); x.fillStyle = g; x.fillRect(0, y - 4, 1024, 8); } for (let i = 0; i < 420; i++) { const r = 14 + rnd() * 50, a = rnd() * 1024, b = rnd() * 1024, g = x.createRadialGradient(a, b, 0, a, b, r), d = rnd() > .5; g.addColorStop(0, d ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); } });
  return new THREE.MeshPhysicalMaterial({ color: '#d9dce0', metalness: 1, roughness: .78, map: tone, roughnessMap: rough, bumpMap: bump, bumpScale: .35 });
}
/* Heat shield: black six-sided tiles */
export function tiles(rx: number, ry: number) {
  const hex = (x: CanvasRenderingContext2D, base: string, line: string, vary: number) => { x.fillStyle = line; x.fillRect(0, 0, 256, 222); const r = 36.95; for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) { const cx = i * 64 + (j % 2 ? 32 : 0), cy = j * 55.5; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(cx + Math.sin(k * Math.PI / 3) * (r - 2.2), cy + Math.cos(k * Math.PI / 3) * (r - 2.2)); x.closePath(); const h = Math.abs(Math.sin(((i + 4) % 4) * 12.9 + ((j + 4) % 4) * 78.2) * 43758.5) % 1, v = parseInt(base) + h * vary | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fill(); } };
  return new THREE.MeshStandardMaterial({ color: '#2a2c31', metalness: 0, roughness: .62, map: canvas(256, 222, x => hex(x, '190', '#5c5c60', 60), true, rx, ry), bumpMap: canvas(256, 222, x => hex(x, '200', '#404040', 0), false, rx, ry), bumpScale: .5 });
}
export const dark = new THREE.MeshStandardMaterial({ color: '#23262b', metalness: .7, roughness: .5 }), engine = new THREE.MeshStandardMaterial({ color: '#8b8f96', metalness: 1, roughness: .34, side: 2 });

const nose = () => { const p = [new THREE.Vector2(R, 0), new THREE.Vector2(R, 3.72)]; for (let i = 1; i <= 26; i++) { const t = i / 26; p.push(new THREE.Vector2(Math.max(.002, R * Math.pow(1 - Math.pow(t, 2.05), .72)), 3.72 + t * (SHIP - 3.72))); } return p; };
export const shipHalf = (from: number, length: number) => new THREE.LatheGeometry(nose(), 48, from, length);
export const boosterBody = () => new THREE.CylinderGeometry(R, R, BOOSTER - .34, 72, 1, true).translate(0, (BOOSTER - .34) / 2, 0);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationZ(rz)).applyMatrix4(new THREE.Matrix4().makeRotationY(ry)).translate(x, y, z);
const beam = (a: THREE.Vector3, b: THREE.Vector3, t: number) => { const d = b.clone().sub(a), g = new THREE.BoxGeometry(t, d.length(), t); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// The open truss on top of the booster, where the ship lights its engines before the two let go.
export const hotRing = () => { const all: THREE.BufferGeometry[] = [], y0 = BOOSTER - .34, n = 18; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, r = R - .015; all.push(beam(P(Math.cos(a) * r, y0, Math.sin(a) * r), P(Math.cos(b) * r, BOOSTER, Math.sin(b) * r), .022), beam(P(Math.cos(b) * r, y0, Math.sin(b) * r), P(Math.cos(a) * r, BOOSTER, Math.sin(a) * r), .022)); } for (const y of [y0, BOOSTER - .02]) all.push(new THREE.TorusGeometry(R - .012, .022, 6, 64).rotateX(Math.PI / 2).translate(0, y, 0)); all.push(new THREE.SphereGeometry(R - .06, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .35, 1).translate(0, y0, 0).toNonIndexed()); return mergeGeometries(all.map(g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!; };
// Version 3 boosters have three grid fins.
export const gridFins = () => { const all: THREE.BufferGeometry[] = []; [0, 2, 4].forEach(k => { const turn = k / 6 * Math.PI * 2 + Math.PI / 2, one: THREE.BufferGeometry[] = [], w = .66, l = .62, h = .11; for (let i = 0; i <= 6; i++) one.push(box(.014, h, l, 0, 0, 0).translate(-w / 2 + i * w / 6, 0, l / 2)); for (let i = 0; i <= 6; i++) one.push(box(w, h, .014, 0, 0, 0).translate(0, 0, i * l / 6)); one.push(box(.1, .1, .12, 0, 0, -.04)); one.forEach(g => all.push(g.translate(0, BOOSTER - 1.15, R + .05).rotateY(turn))); }); return mergeGeometries(all)!; };
export const chines = () => mergeGeometries([0, 1, 2, 3].map(k => box(.09, 2.5, .13, 0, 1.45, R + .02).rotateY(k * Math.PI / 2 + .5)))!;
const bell = (r: number, h: number) => new THREE.LatheGeometry([[.32, 1], [.26, .86], [.42, .62], [.72, .32], [.92, .1], [1, 0]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), 20);
export const boosterEngines = () => { const at: number[][] = []; for (let i = 0; i < 3; i++) at.push([.085, i / 3]); for (let i = 0; i < 10; i++) at.push([.225, i / 10]); for (let i = 0; i < 20; i++) at.push([.375, i / 20]); return mergeGeometries([...at.map(([r, a]) => bell(.052, .2).translate(Math.cos(a * Math.PI * 2) * r, -.17, Math.sin(a * Math.PI * 2) * r)), new THREE.CircleGeometry(R - .01, 48).rotateX(Math.PI / 2).translate(0, .03, 0)])!; };
export const shipEngines = () => mergeGeometries([...[0, 1, 2].flatMap(i => { const a = i / 3 * Math.PI * 2, b = a + Math.PI / 3; return [bell(.055, .2).translate(Math.cos(a) * .1, .02, Math.sin(a) * .1), bell(.115, .3).translate(Math.cos(b) * .27, -.04, Math.sin(b) * .27)]; }), new THREE.CircleGeometry(R - .01, 48).rotateX(Math.PI / 2).translate(0, .26, 0)])!;
const flap = (pts: number[][]) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 2 }).translate(0, 0, -.025); };
export const flaps = () => { const aft = [[0, .28], [.40, .16], [.44, .26], [.44, 1.02], [.12, 1.6], [0, 1.7]], fore = [[-.1, 3.78], [.27, 3.86], [.29, 3.96], [.18, 4.3], [-.12, 4.62]]; return mergeGeometries([aft, fore].flatMap((p, i) => [1, -1].map(s => { const g = flap(p); if (s < 0) { g.scale(-1, 1, 1); const q = g.index; if (!q) { const a = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array; for (let k = 0; k < a.length; k += 9) for (let j = 0; j < 3; j++) { [a[k + 3 + j], a[k + 6 + j]] = [a[k + 6 + j], a[k + 3 + j]]; [n[k + 3 + j], n[k + 6 + j]] = [n[k + 6 + j], n[k + 3 + j]]; } } } return g.rotateY(i ? s * -.5 : 0).translate(s * (R - .03) * (i ? Math.cos(.5) : 1), 0, i ? -(R - .03) * Math.sin(.5) * .6 : 0); })))!; };

/* The launch tower and its two arms */
export const TOWER = { x: -1.75, w: .62, h: 14.7 };
export function tower() {
  const { x, w, h } = TOWER, all: THREE.BufferGeometry[] = [], c = [[-w, -w], [w, -w], [w, w], [-w, w]], n = 11, s = h / n;
  c.forEach(([a, b]) => all.push(box(.12, h, .12, x + a, h / 2, b)));
  for (let i = 0; i < n; i++) c.forEach(([a, b], k) => { const [p, q] = c[(k + 1) % 4], y = i * s; all.push(beam(P(x + a, y + s, b), P(x + p, y + s, q), .055), beam(P(x + (i % 2 ? a : p), y, i % 2 ? b : q), P(x + (i % 2 ? p : a), y + s, i % 2 ? q : b), .05)); });
  all.push(box(1.5, .3, 1.5, x, h + .1, 0), beam(P(x, h, 0), P(x, h + 1.1, 0), .05), box(.42, h * .96, .3, x - .1, h / 2, 0));
  return mergeGeometries(all)!;
}
export const arm = (s: number) => { const all: THREE.BufferGeometry[] = [], L = 3.1, H = .42; for (const y of [0, H]) all.push(beam(P(0, y, 0), P(L, y * .75 + .05, 0), .085)); for (let i = 0; i < 8; i++) all.push(beam(P(i * L / 8, i % 2 ? .02 : H * .9, 0), P((i + 1) * L / 8, i % 2 ? H * .9 : .02, 0), .05)); all.push(box(1.5, .06, .1, 2.1, H * .82 + .06, -s * .03)); return mergeGeometries(all)!; };
export const mount = () => { const all: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; all.push(beam(P(Math.cos(a) * .95, 0, Math.sin(a) * .95), P(Math.cos(a) * .66, 1.72, Math.sin(a) * .66), .17)); } all.push(new THREE.TorusGeometry(.66, .15, 10, 48).rotateX(Math.PI / 2).translate(0, 1.78, 0).toNonIndexed()); return mergeGeometries(all.map(g => { const q = g.index ? g.toNonIndexed() : g; return q; }))!; };

/* Fire: a hollow shape lit from inside, with shock diamonds near the engines and noise running down it */
export const flameGeometry = () => { const p: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40; p.push(new THREE.Vector2(.62 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * .22 + t * .16 - t ** 3 * .5, -t)); } return new THREE.LatheGeometry(p, 40); };
export const flameMaterial = (inner: boolean) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { t: { value: 0 }, on: { value: 0 }, thin: { value: 0 } },
  vertexShader: 'varying vec3 vN;varying vec3 vV;varying vec3 vP;uniform float thin;void main(){vP=position;vec3 p=position;p.xz*=1.+thin*(-p.y)*2.4;vec4 v=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}',
  fragmentShader: `varying vec3 vN;varying vec3 vV;varying vec3 vP;uniform float t;uniform float on;uniform float thin;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
    void main(){float y=-vP.y,a=atan(vP.z,vP.x);float face=pow(abs(dot(normalize(vN),normalize(vV))),${inner ? '2.2' : '1.5'});
      float q=n(vec2(a*2.5,y*9.-t*9.))*.6+n(vec2(a*5.,y*22.-t*17.))*.4,fade=pow(1.-y,${inner ? '2.4' : '1.5'})*smoothstep(0.,.02,y);
      float shock=${inner ? '1.+.9*pow(.5+.5*cos(y*58.),6.)*exp(-y*4.)*(1.-thin)' : '1.'};
      vec3 hot=mix(vec3(1.,.97,.92),vec3(.86,.82,1.),thin),mid=mix(vec3(1.,.60,.24),vec3(.52,.46,1.),thin),far=mix(vec3(.95,.27,.07),vec3(.24,.26,.85),thin);
      vec3 c=${inner ? 'mix(hot,mid,smoothstep(.12,.75,y))' : 'mix(mid,far,smoothstep(.1,.8,y))'};
      gl_FragColor=vec4(c*shock*(.72+.6*q)*${inner ? '1.9' : '.95'},face*fade*(.5+.7*q)*on*(1.-thin*.45));}`
});
/* Smoke and cloud: soft round puffs that remember when they were born */
export function puffs(n: number) { const g = new THREE.BufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set([rnd(), rnd(), rnd(), rnd()], i * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200); return g; }
const PUFF = 'varying vec4 vC;varying float vR;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}void main(){vec2 u=gl_PointCoord-.5;float d=length(u),k=n(u*5.+vR*17.)*.6+n(u*11.+vR*31.)*.4,a=smoothstep(.5,.08,d+k*.22);gl_FragColor=vec4(vC.rgb*(.72+.5*(k-u.y*.9)),vC.a*a);}';
export const smokeMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 }, fire: { value: 0 }, day: { value: 1 }, scale: { value: 800 } },
  vertexShader: `attribute vec4 s;varying vec4 vC;varying float vR;uniform float t;uniform float on;uniform float fire;uniform float day;uniform float scale;void main(){float life=fract(s.x+t*.085),a=s.y*6.2832,r=.5+pow(life,.62)*(4.5+s.z*8.)*(.35+.65*on);vec3 p=vec3(cos(a)*r,.25+life*(.5+s.w*4.2)*on,sin(a)*r*.8);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(1.1+life*4.6)*(.6+.6*s.w)*scale/-v.z;float glow=fire*exp(-r*.42);vC=vec4(mix(vec3(.62,.58,.56),vec3(1.,.62,.32)*1.6,glow)*mix(.5,1.05,day),on*(1.-life)*smoothstep(0.,.06,life)*.6);vR=s.z;}`, fragmentShader: PUFF });
export const cloudMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { on: { value: 0 }, drop: { value: 0 }, scale: { value: 800 } }, vertexShader: 'attribute vec4 s;varying vec4 vC;varying float vR;uniform float on;uniform float drop;uniform float scale;void main(){vec3 p=vec3((s.x-.5)*46.,36.+s.y*26.-drop,(s.z-.72)*40.-2.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(7.+s.w*10.)*scale/-v.z;vC=vec4(vec3(1.,.93,.88),on*.5*smoothstep(.6,5.,-v.z));vR=s.w;}', fragmentShader: PUFF });
/* The sky from the ground up: warm near the horizon, deep blue above, black at height with a thin blue line of air */
export const skyDome = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { alt: { value: 0 }, sun: { value: new THREE.Vector3(.75, .16, -.65).normalize() } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float alt;uniform vec3 sun;void main(){vec3 n=normalize(d);float y=n.y+alt*.16,up=clamp(y,0.,1.),s=max(0.,dot(n,sun));
  vec3 low=mix(vec3(.62,.40,.27),vec3(.95,.60,.34),pow(s,3.)),mid=vec3(.23,.31,.46),top=vec3(.035,.062,.135);vec3 c=mix(low,mid,smoothstep(0.,.22,up));c=mix(c,top,smoothstep(.12,.75,up));c+=vec3(1.,.72,.42)*(pow(s,90.)*.8+pow(s,9.)*.22);
  vec3 space=vec3(.20,.42,.9)*exp(-abs(y)*24.)*1.3+vec3(.5,.7,1.)*exp(-abs(y)*90.);space+=vec3(.002,.003,.007);c=mix(c,space,smoothstep(.25,.95,alt));
  vec3 below=mix(vec3(.46,.31,.225),vec3(.045,.10,.19)+vec3(.12,.2,.34)*exp(y*7.),smoothstep(.05,.7,alt));c=mix(c,below,smoothstep(.004,-.012-.02*alt,y));gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
