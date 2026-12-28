// The Cybercab, live. The body is this site's own model; paint, glass, gaps and the light bar are worked out per pixel from where they sit on it.
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { power, useOnScreen } from '../lib/store';

const GOLD = new THREE.Color(.66, .475, .255), XR = (351 - 900) * .00247, XF = (1483 - 900) * .00247, ZC = .386, RA = .418;
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const files = async () => {
  const load = (u: string) => new THREE.TextureLoader().loadAsync(u), [m, side, top, tag] = await Promise.all([fetch('models/cybercab.json').then(r => { if (!r.ok) throw new Error('model'); return r.json(); }), load('models/cybercab-side.webp'), load('models/cybercab-top.webp'), plate()]);
  for (const t of [side, top]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; }
  const g = new THREE.BufferGeometry(), at = new Int16Array(bytes(m.position).buffer), n = new Int16Array(bytes(m.normal).buffer);
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(at, v => v / 32767 * m.scale), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.index).buffer), 1));
  return { g, side, top, tag, name: nameplate() };
};
// The Cybercab name, in lettering drawn for this site: each letter is a few straight strokes in a box one unit high.
const NAME: [number, number[][][]][] = (() => {
  const C = [[[.98, .86], [.34, 1.02], [0, .52], [.14, 0], [.92, .13]]], Y = [[[0, 1], [.40, .44]], [[.98, 1.06], [.16, -.3]]], B = [[[.02, 1], [.74, .93], [.70, .62], [.14, .53], [.84, .40], [.76, .08], [.05, 0], [.17, 1.12]]],
    E = [[[.92, .98], [.16, .95], [.04, .02], [.86, .08]], [[.10, .5], [.72, .55]]], R = [[[.04, -.08], [.18, .98], [.84, .84], [.76, .54], [.12, .46], [.98, -.14]]], A = [[[0, -.06], [.56, 1.08], [.88, -.04]], [[.10, .30], [.86, .36]]];
  return [[.92, C], [.80, Y], [.84, B], [.82, E], [.86, R], [.92, C], [.84, A], [.84, B]];
})();
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const picture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
function nameplate() {
  const [c, x] = canvas(2048, 512), high = 236, gap = 40, wide = NAME.reduce((n, [w]) => n + w * high + gap, -gap); const at = (2048 - wide) / 2;
  x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 512); x.lineJoin = 'miter'; x.miterLimit = 3;
  // A flat pen: level strokes come out thinner than upright ones.
  // Red holds the letters, green the letters with their black outline.
  x.globalCompositeOperation = 'lighter';
  for (const [color, more] of [['#0f0', 50], ['#f00', 0]] as const) {
    let to = at; x.strokeStyle = color;
    for (const [w, strokes] of NAME) { for (const line of strokes) { x.save(); x.scale(1, .62); x.lineWidth = 44 + more; x.beginPath(); for (const [a, b] of line) x.lineTo(to + a * w * high + (b - .5) * 56, (374 - b * high) / .62); x.stroke(); x.restore(); } to += w * high + gap; }
  }
  return picture(c);
}
async function plate() {
  await document.fonts.load('700 100px Geist').catch(() => {});
  const [c, x] = canvas(1024, 512); x.fillStyle = '#eceae4'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = '#14161a'; x.lineWidth = 10; x.beginPath(); x.roundRect(26, 26, 972, 460, 40); x.stroke();
  x.fillStyle = '#14161a'; for (const a of [250, 774]) for (const b of [74, 438]) { x.beginPath(); x.arc(a, b, 15, 0, 7); x.fill(); }
  x.font = '700 150px Geist, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText('TheXTracker', 512, 310, 890);
  const t = picture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let asked: ReturnType<typeof files> | null = null;
const lamp = { value: 0 };
RectAreaLightUniformsLib.init();

function paint(side: THREE.Texture, top: THREE.Texture, name: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: .33, clearcoat: .35, clearcoatRoughness: .12, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { side: { value: side }, over: { value: top }, word: { value: name }, lamp });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;varying vec3 vN;varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN=normal;vS=determinant(mat3(modelMatrix))<0.?-1.:1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec3 vN;varying float vS;uniform sampler2D word;uniform sampler2D side;uniform sampler2D over;uniform float lamp;
      float edge(float d){float w=fwidth(d);return 1.-smoothstep(-w,w,d);}
      float clipped(vec2 u){return step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);}
      float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`)
      .replace('#include <color_fragment>', `
      vec3 nn=normalize(vN);float ay=abs(vP.y);
      float rim=min(distance(vP.xz,vec2(${XR.toFixed(4)},${ZC})),distance(vP.xz,vec2(${XF.toFixed(4)},${ZC})))-${RA};if(ay>.5){float w=max(fwidth(rim),1e-5);diffuseColor.a=clamp(rim/w+.5,0.,1.);if(diffuseColor.a<.02)discard;}
      vec2 us=vec2((vP.x/.00247+950.)/1900.,1.-(608.-vP.z/.00239)/640.),ut=vec2(vP.x/2.4,1.-ay);
      vec3 S=texture2D(side,us).rgb*clipped(us),T=texture2D(over,ut).rgb*clipped(ut);float F=texture2D(over,us).b*clipped(us);
      float topface=step(.30,nn.z)*step(.60,vP.z),glassS=S.r*step(.42,abs(nn.y))*step(.86,vP.z),glass=max(glassS,T.r*topface);
      float seen=smoothstep(.12,.4,abs(dot(normalize(vNormal),normalize(vViewPosition))));float gap=max(S.g*step(.45,ay),T.g*topface)*seen,trim=max(S.b*step(vP.x,1.86)*step(.5,ay),step(vP.z,.292)*step(1.55,vP.x));
      // The back, from the top down: dark hatch glass with a brake light, the light bar, the name, the brake lights and the black bumper.
      float back=step(vP.x,-1.9)*smoothstep(.3,.5,-nn.x),pane=box(vec2(vP.x+1.60,ay*(1.+.16*(vP.x+1.60))),vec2(.36,.53),.09),hatch=topface*step(vP.x,-1.1),pits=back*edge(box(vec2(ay,vP.z-.800),vec2(.80,.036),.034));
      float barR=back*edge(box(vec2(ay,vP.z-.824),vec2(.785,.0055),.005)),washR=pits*smoothstep(.765,.826,vP.z)*step(vP.z,.829),high=hatch*edge(box(vec2(vP.x+1.275,ay-.13),vec2(.007,.11),.006)),stop=back*edge(box(vec2(ay-.60,vP.z-.505),vec2(.17,.011),.010));
      float seam=back*edge(abs(box(vec2(ay,vP.z-.80),vec2(.725,.262),.05))-.0028)*step(vP.z,.90)*seen;
      glass=max(glass,hatch*edge(pane));gap=max(gap,max(seam,hatch*edge(abs(pane)-.004)*seen));trim=max(mix(trim,edge(vP.z-.486),back),pits);
      // The name on both doors and under the light bar. The far half of the body is a mirror image, so its letters are turned back.
      float door=step(.5,ay)*step(.5,abs(nn.y));vec2 uw=door>.5?vec2(.5-vS*(vP.x-.13)/1.16,.5+(vP.z-.785)/.29):vec2(.5-vS*vP.y/.94,.5+(vP.z-.648)/.235);
      vec2 ink=texture2D(word,uw).rg*clipped(uw)*max(door,back)*smoothstep(.02,.2,seen);float letters=ink.r;
      float post=F*glassS,dd=2.19-vP.x,zl=.572+dd*.12+dd*dd*.33,thin=clamp((vP.x-1.79)*7.,0.,1.),dz=vP.z-zl,front=step(1.80,vP.x)*step(.4,vP.z);
      float slot=front*edge(abs(dz)-.024*thin),led=front*edge(abs(dz-.008*thin)-.0065*thin),led2=front*edge(abs(dz+.011*thin)-.0022*thin);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.002),gap);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),trim);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.005,.006),max(glass,slot));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006),ink.g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.80,.78),letters);
      float dull=max(max(gap,trim),max(glass,slot));dull=max(dull,ink.g);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(mix(roughness,.8,gap),.42,trim),mix(.13,.08,max(post,slot)),max(glass,slot));roughnessFactor=mix(roughnessFactor,.45,ink.g);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-dull);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(vec3(.80,.90,1.)*led*9.+vec3(.6,.8,1.)*led2*2.+vec3(1.,.035,.02)*(barR*4.5+washR*washR*.9+high*1.5+stop*1.3))*lamp+vec3(.8,.8,.78)*letters*.24;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-dull;material.specularColor*=mix(1.,.3,glass);');
  };
  return m;
}
const DISC = [[.0005, .812], [.02, .813], [.036, .822], [.044, .836], [.052, .839], [.12, .842], [.2, .843], [.262, .838], [.268, .832], [.2705, .826], [.274, .826], [.277, .832], [.3, .834], [.33, .829], [.341, .822], [.344, .808]], TIRE = [[.343, .8], [.344, .822], [.35, .836], [.362, .843], [.374, .842], [.382, .834], [.386, .82], [.386, .63], [.375, .61], [.3, .61]];
const lathe = (p: number[][]) => new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), 96);

function Body({ onReady }: { onReady: () => void }) {
  const { g, side, top, tag, name } = use(asked ||= files()), mat = useMemo(() => paint(side, top, name), []), parts = useMemo(() => ({ disc: lathe(DISC), tire: lathe(TIRE), well: lathe([[RA + .006, .8], [RA + .006, .5], [0, .5]]), wellF: lathe([[RA + .006, .72], [RA + .006, .5], [0, .5]]) }), []);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(id); }, []);
  // The model has x forward and z up; the group below stands it on three.js' floor.
  return <group rotation-x={-Math.PI / 2}>
    <mesh geometry={g} material={mat} /><mesh geometry={g} material={mat} scale-y={-1} />
    {[XR, XF].map(x => [1, -1].map(s => <group key={x + '' + s} position={[x, 0, ZC]} rotation-x={s < 0 ? Math.PI : 0}>
      <mesh geometry={parts.disc} position-y={x > 0 ? -.024 : -.004}><meshPhysicalMaterial color={GOLD} metalness={1} roughness={.3} clearcoat={.35} clearcoatRoughness={.12} side={2} /></mesh>
      <mesh geometry={parts.tire} position-y={x > 0 ? -.024 : -.004}><meshStandardMaterial color={[.010, .010, .011]} roughness={.62} side={2} /></mesh>
      <mesh geometry={x > 0 ? parts.wellF : parts.well}><meshBasicMaterial color={[.0015, .0015, .0015]} side={2} /></mesh></group>))}
    <mesh position={[-2.186, 0, .355]}><boxGeometry args={[.012, .37, .185]} /><meshStandardMaterial color={[.02, .02, .022]} roughness={.5} /></mesh>
    <mesh position={[-2.193, 0, .355]} rotation={[Math.PI / 2, -Math.PI / 2, 0]}><planeGeometry args={[.35, .175]} /><meshStandardMaterial map={tag} emissiveMap={tag} emissive="#fff" emissiveIntensity={.32} roughness={.5} /></mesh>
    <Glow />
  </group>;
}
// The soft light around the bars, cold white in front and red behind.
function Glow() {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(190,215,255,.9)'); g.addColorStop(.18, 'rgba(140,175,255,.32)'); g.addColorStop(.5, 'rgba(110,150,255,.07)'); g.addColorStop(1, 'rgba(90,130,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }, []);
  const mats = useRef<THREE.SpriteMaterial[]>([]), reds = useRef<THREE.SpriteMaterial[]>([]), dir = new THREE.Vector3(), at = new THREE.Vector3(), eye = new THREE.Vector3(), q = new THREE.Quaternion();
  const spots = useMemo(() => [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8].map(y => { const u = Math.abs(y) / .875, x = 2.19 - .2 * u * u - .36 * u ** 5; return { x, y, z: .575 + (2.19 - x) * .15 + (2.19 - x) ** 2 * .33 }; }), []), root = useRef<THREE.Group>(null);
  useFrame(({ camera }) => { const g = root.current!; g.getWorldQuaternion(q); g.getWorldPosition(at); dir.set(1, 0, 0).applyQuaternion(q); eye.copy(camera.position).sub(at).normalize(); const face = dir.dot(eye); mats.current.forEach(m => { m.opacity = lamp.value * Math.max(0, face) * .5; }); reds.current.forEach(m => { m.opacity = lamp.value * Math.max(0, -face) * .16; }); });
  return <group ref={root}>{spots.map((p, i) => <sprite key={i} position={[p.x + .03, p.y, p.z]} scale={[.62, .5, 1]}><spriteMaterial ref={m => { if (m) mats.current[i] = m; }} map={tex} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} /></sprite>)}
    {[-.6, -.45, -.3, -.15, 0, .15, .3, .45, .6].map((y, i) => <sprite key={y} position={[-2.30 + .13 * Math.abs(y / .875) ** 3, y, .82]} scale={[.5, .34, 1]}><spriteMaterial ref={m => { if (m) reds.current[i] = m; }} map={tex} color="#ff2a1c" blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} /></sprite>)}</group>;
}

/* Studio: the same softboxes as the still picture, turned into light on the paint */
const BOX: [number[], number[], number, number, number, string][] = [
  [[-.2, 0, 3.4], [-.2, 0, 0], 4.6, .9, 9, '#ffe6c2'], [[-3.2, -4.2, 1.9], [0, 0, .7], 5, .6, 8, '#c7e0ff'], [[-6.2, 2.6, 1], [-1.2, .4, .7], 2.2, 1, 16, '#ffe6c2'],
  [[1.6, 5.8, 1.5], [.2, 0, .55], 5, 2.6, 2.6, '#ffe6c2'], [[2, -5.5, 2.4], [.4, 0, .6], 4, .5, 3, '#c7e0ff']];
const flip = ([x, y, z]: number[]) => [x, z, -y] as [number, number, number];
const Studio = () => <Environment frames={1} resolution={power === 'full' ? 512 : 256}><color attach="background" args={['#030406']} />{BOX.map(([at, to, w, h, n, c], i) => <Lightformer key={i} form="rect" position={flip(at)} target={flip(to)} scale={[w, h, 1]} intensity={n} color={c} />)}</Environment>;

function Stage({ onReady, spin }: { onReady: () => void; spin: React.RefObject<{ to: number; held: boolean; touched: boolean }> }) {
  const car = useRef<THREE.Group>(null), nose = useRef<THREE.RectAreaLight>(null), { camera, size, scene } = useThree(), up = useRef(0), ready = useRef(false), yaw = useRef(0), look = useRef([0, 0]);
  // The camera of the still picture, moved so that the live car stands exactly where the picture had it.
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera, W = size.width, H = size.height, wide = innerWidth > 759; let w: number, h: number, l: number, t: number;
    if (wide) { h = Math.min(H, innerWidth * .44); w = h * 2560 / 1110; l = W * 1.025 - w; const deep = innerWidth <= 1180 && document.querySelector('.night.top .n6'); t = H * (deep ? .63 : .67) - .76 * h; }
    else { w = W * 1.06 * 1.6; h = w * 1110 / 2560; l = -W * .03 - w * .375; t = 6 - h * 60 / 1110; }
    c.position.set(6.3, 1.12, -5); c.lookAt(.05, .62, 0); c.near = .5; c.far = 60; c.aspect = w / h; c.fov = 2 * Math.atan(18 / 44 / c.aspect) * 180 / Math.PI;
    c.setViewOffset(w, h, -l - .2 * w, -t + .02 * w, W, H); c.updateProjectionMatrix();
  }, [size]);
  useEffect(() => { const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') look.current = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; }; addEventListener('pointermove', move, { passive: true }); return () => removeEventListener('pointermove', move); }, []);
  useFrame((s, dt) => {
    if (!car.current) return; dt = Math.min(dt, .25); if (ready.current) up.current += dt;
    // The still picture hands over at half light, then the light bar comes on and the studio brightens.
    const t = up.current; lamp.value = Math.min(1, Math.max(0, t / .35)) * (t > .12 && t < .2 ? .3 : 1); const k = Math.min(1, Math.max(0, (t - .3) / 1.4)); scene.environmentIntensity = .45 + (1 - (1 - k) ** 3) * .62;
    if (nose.current) nose.current.intensity = 2 + 5 * k;
    const st = spin.current!, idle = st.touched ? 0 : Math.sin(Math.max(0, t - 2.2) * .28) * .16 - look.current[0] * .1; yaw.current += (st.to + idle - yaw.current) * (1 - Math.exp(-dt * (st.held ? 14 : 3.2)));
    // Seen from the side the car is longer, so it steps back to stay in the picture.
    const side = Math.max(0, (Math.abs(Math.sin(.671 - yaw.current)) - .62) / .38); car.current.rotation.y = yaw.current; car.current.scale.setScalar(1 - .2 * side); car.current.position.set(-.42 * side, 0, -.52 * side);
  });
  useEffect(() => { nose.current?.lookAt(1.8, .45, 0); }, []);
  return <><Studio /><rectAreaLight ref={nose} position={[7.5, .7, .4]} width={3.4} height={.7} color="#ffe3bd" intensity={0} /><group ref={car}><Suspense fallback={null}><Body onReady={() => { ready.current = true; onReady(); }} /></Suspense></group>
    <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[40, 40]} /><MeshReflectorMaterial resolution={power === 'full' ? 1024 : 512} blur={[320, 90]} mixBlur={1.1} mixStrength={30} depthScale={1.1} minDepthThreshold={.35} maxDepthThreshold={1.3} color="#08090a" metalness={1} roughness={1} mirror={.5} /></mesh></>;
}

export default function Car({ onReady }: { onReady: () => void }) {
  const [box, on] = useOnScreen<HTMLDivElement>(), spin = useRef({ to: 0, held: false, touched: false }), [hint, setHint] = useState(false), [used, setUsed] = useState(false);
  const from = useRef([0, 0, 0]);
  const down = (e: React.PointerEvent) => { if (e.button) return; from.current = [e.clientX, spin.current.to, e.clientX]; spin.current.held = true; (e.target as Element).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => { if (!spin.current.held) return; const d = e.clientX - from.current[0]; if (Math.abs(d) > 4) { spin.current.touched = true; setUsed(true); } spin.current.to = from.current[1] + d / (innerWidth < 760 ? 120 : 210); from.current[2] = e.movementX; };
  const up = () => { if (!spin.current.held) return; spin.current.held = false; if (spin.current.touched) spin.current.to += from.current[2] * .03; };
  return <div className="live3d" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="A gold Cybercab in 3D. Drag to turn it.">
    <Canvas frameloop={on ? 'always' : 'never'} dpr={[1, power === 'full' ? 2 : 1.5]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .82; gl.setClearColor('#08090B', 0); }}><Stage spin={spin} onReady={() => { onReady(); setTimeout(() => setHint(true), 2600); }} /></Canvas>
    <span className={`turnhint${hint && !used ? ' on' : ''}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5M12 17l3-3M12 17l3 3" /></svg>Drag to turn</span></div>;
}
