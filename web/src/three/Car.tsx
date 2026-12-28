// The Cybercab, live. The body is this site's own model; paint, glass, gaps and the light bar are worked out per pixel from where they sit on it.
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { power, useOnScreen } from '../lib/store';

const GOLD = new THREE.Color(.64, .425, .165), XR = -1.405, XF = 1.405, RR = .397, RF = .357, ARCH_R = .452, ARCH_F = .405;
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// The Cybercab name as it is written on the car, traced from a photo: 1000 units wide, 377 high.
const NAME = 'M724 363L720 362L710 354L669 313L637 286L557 212L544 204L541 204L537 212L527 243L524 250L520 252L516 250L516 240L518 228L516 225L505 228L450 237L407 243L388 244L385 241L384 238L395 214L396 209L393 207L365 219L265 269L254 270L251 268L251 265L267 225L287 196L287 190L282 181L285 171L294 167L303 165L316 147L331 116L336 101L340 79L347 75L358 58L363 58L367 64L369 72L368 83L356 103L338 138L322 163L321 169L324 172L347 178L385 182L403 188L408 187L419 173L428 154L429 148L425 141L426 136L432 131L444 126L452 117L460 112L463 113L465 116L465 133L469 138L515 161L530 164L535 163L537 160L539 152L538 126L544 109L548 105L555 106L563 117L568 119L626 128L671 128L677 130L684 138L693 133L702 123L711 119L715 120L718 133L727 150L728 155L726 158L722 159L709 146L704 143L700 144L670 173L647 200L644 206L648 207L699 198L755 184L760 177L773 148L776 138L776 129L780 119L786 109L792 106L796 105L800 108L806 116L806 133L808 147L811 163L816 173L821 174L836 170L867 162L877 158L882 152L911 72L929 31L937 9L941 1L944 0L945 2L942 7L942 15L939 19L933 43L905 123L898 146L898 151L900 153L903 153L974 142L997 139L1000 141L992 149L968 165L941 189L915 209L896 225L874 249L859 259L854 259L850 256L847 250L847 244L864 212L872 187L873 177L870 175L864 175L826 186L821 189L820 195L828 226L837 275L843 295L842 306L837 305L832 294L806 206L803 196L799 193L782 195L761 202L756 208L743 235L735 242L730 242L728 239L742 210L742 206L739 204L682 215L675 218L654 222L642 227L628 235L614 240L617 246L719 346L726 357L726 361ZM154 377L151 376L150 372L150 361L153 352L161 338L168 332L181 306L211 258L223 228L220 222L168 164L158 158L151 156L142 156L133 160L111 174L34 229L32 234L34 235L45 236L64 233L90 233L117 230L151 224L165 217L186 221L191 224L192 230L189 238L181 244L148 245L117 246L97 250L15 252L8 254L2 253L0 250L3 236L13 225L39 212L63 193L118 153L133 141L137 132L139 130L161 129L167 132L169 135L170 145L173 150L189 164L223 206L231 211L237 208L247 189L260 169L272 143L276 140L283 140L288 145L288 157L246 217L244 231L236 235L231 243L186 327L169 362L161 373ZM560 169L579 163L614 157L626 153L640 146L642 143L637 140L622 138L576 137L567 138L557 145L550 166L551 168L553 170ZM778 183L794 180L798 176L799 171L795 153L791 147L785 150L775 169L772 180L774 183ZM601 225L613 210L634 192L666 162L672 155L672 152L669 152L648 160L629 166L575 177L560 183L559 186L563 191L597 224ZM450 185L479 180L494 173L495 169L490 165L476 157L463 153L457 153L444 168L436 181L438 185ZM881 216L892 210L952 164L955 162L955 160L916 163L893 170L886 186L878 214L878 216ZM417 223L451 222L483 216L506 204L524 201L527 198L527 195L517 183L506 184L482 193L443 201L428 206L417 212L411 219L410 221L412 223ZM282 241L306 231L360 200L364 195L358 193L327 189L307 189L278 233L276 239L278 241Z';
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const picture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
function script() {
  const [c, x] = canvas(2048, 1024); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024); x.translate(24, 126); x.scale(2, 2); x.fillStyle = '#fff'; x.fill(new Path2D(NAME), 'evenodd'); return picture(c);
}
// The dark plate the show cars carry, with this site's name.
async function plate() {
  await document.fonts.load('600 100px Geist').catch(() => {});
  const [c, x] = canvas(1024, 512); x.fillStyle = '#1b1a19'; x.fillRect(0, 0, 1024, 512);
  for (const a of [215, 809]) for (const b of [54, 458]) { x.fillStyle = '#080808'; x.beginPath(); x.arc(a, b, 15, 0, 7); x.fill(); x.fillStyle = '#77787a'; x.beginPath(); x.arc(a, b, 10, 0, 7); x.fill(); }
  x.fillStyle = '#c9cdd4'; x.font = '600 158px Geist, sans-serif'; x.textAlign = 'center'; x.fillText('TheXTracker', 512, 312, 900);
  const t = picture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const files = async () => {
  const load = (u: string) => new THREE.TextureLoader().loadAsync(u), [m, side, top, tag] = await Promise.all([fetch('models/cybercab.json').then(r => { if (!r.ok) throw new Error('model'); return r.json(); }), load('models/cybercab-side.webp'), load('models/cybercab-top.webp'), plate()]);
  for (const t of [side, top]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; }
  const g = new THREE.BufferGeometry(), shorts = (k: string) => new Int16Array(bytes(m[k]).buffer);
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(shorts('position'), v => v / 32767 * m.scale), 3)); g.setAttribute('normal', new THREE.BufferAttribute(shorts('normal'), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(shorts('uv'), v => v / 32767 * 2), 2)); g.setAttribute('part', new THREE.BufferAttribute(Float32Array.from(bytes(m.part)), 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.index).buffer), 1));
  return { g, side, top, tag, name: script() };
};
let asked: ReturnType<typeof files> | null = null;
const lamp = { value: 0 };
RectAreaLightUniformsLib.init();

// Parts of the model: 0 bonnet, roof and hatch, 1 sides and nose, 2 gloss blade, 3 lit slope under it, 4 grey bumpers and sills, 5 clear lens, 6 red reflector, 7 dark gaps, 8 light strip, 10 tail panel.
function paint(side: THREE.Texture, top: THREE.Texture, name: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: .82, roughness: .36, clearcoat: 1, clearcoatRoughness: .05, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { side: { value: side }, over: { value: top }, word: { value: name }, lamp });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;varying vec3 vP;varying vec3 vN;varying vec2 vU;varying float vS;flat varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN=normal;vU=uv;vK=part;vS=determinant(mat3(modelMatrix))<0.?-1.:1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec3 vN;varying vec2 vU;varying float vS;flat varying float vK;uniform sampler2D side;uniform sampler2D over;uniform sampler2D word;uniform float lamp;
      float is(float k){return step(abs(vK-k),.5);}
      float edge(float d){float w=fwidth(d);return 1.-smoothstep(-w,w,d);}
      float inside(vec2 u){return step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);}
      float ink(vec2 p){vec2 u=vec2((24.+p.x*2000.)/2048.,1.-(126.+p.y*2000.)/1024.);return texture2D(word,u).r*inside(u);}`)
      .replace('#include <color_fragment>', `
      vec3 nn=normalize(vN);float ay=abs(vP.y);
      float rr=distance(vP.xz,vec2(${XR},${RR}))-${ARCH_R},rf=distance(vP.xz,vec2(${XF},${RF}))-${ARCH_F},rim=min(rr,rf);
      if(ay>.5&&vK<8.5&&vK!=2.&&vK!=3.){float w=max(fwidth(rim),1e-5);diffuseColor.a=clamp(rim/w+.5,0.,1.);if(diffuseColor.a<.02)discard;}
      float shell=max(is(0.),is(1.)),seen=smoothstep(.08,.3,abs(dot(normalize(vNormal),normalize(vViewPosition))));
      vec3 S=texture2D(side,vec2((vP.x+2.4)/4.8,(vP.z-.25)/1.2)).rgb,T=texture2D(over,vec2((vP.x+2.4)/4.8,1.-ay/.9)).rgb;
      float flank=shell*smoothstep(.22,.34,abs(nn.y))*step(.45,ay),lid=is(0.)*smoothstep(.10,.2,nn.z);
      float glass=max(S.r*flank*step(-1.3,vP.x),T.r*lid),post=S.b*flank;
      float gap=max(S.g*flank*step(.28,vP.z),T.g*is(0.)*step(.62,vP.z))*seen;
      float grey=is(4.),dark=max(is(7.),is(9.)),gloss=is(2.),red=is(3.),strip=is(8.),clear=is(5.),refl=is(6.);
      float amber=is(1.)*step(1.5,vP.x)*step(.5,ay)*edge(abs(rf-.022)-.013)*edge(abs(vP.z-.405)-.093);refl=max(refl,0.);
      float wedge=0.;
      // The name: black on both front doors and across the hatch. The far half of the body is a mirror image, so its letters are turned back.
      vec2 dp=vS<0.?vec2((vP.x-.155)/.735,(.645-vP.z)/.735):vec2((.885-vP.x)/.735,(.645-vP.z)/.735),hp=vec2(.5-vS*vP.y/.92,(-1.755-vP.x)/.92);
      float letters=max(ink(dp)*is(1.)*step(.5,ay),ink(vec2(hp.x,hp.y))*is(0.)*step(vP.x,-1.4)*lid);
      vec3 c=diffuseColor.rgb;
      c=mix(c,vec3(.003),letters);c=mix(c,vec3(.0015),gap);c=mix(c,vec3(.010,.011,.012),max(glass,max(gloss,strip)));c=mix(c,vec3(.001),post);c=mix(c,vec3(.034,.035,.038),grey);c=mix(c,vec3(.003),dark);
      c=mix(c,vec3(.045,.048,.052),clear);c=mix(c,vec3(.20,.005,.006),refl);c=mix(c,vec3(.75,.16,.01),amber);c=mix(c,vec3(.05,.0,.0),red);diffuseColor.rgb=c;
      float slick=max(glass,max(gloss,strip)),plain=max(max(letters,max(gap,red)),max(max(grey,dark),max(slick,max(clear,max(refl,amber)))));
      float along=vU.y,lit=is(8.)*edge(abs(vU.x-(.30-.10*smoothstep(0.,.25,along)))-mix(.075,.075,smoothstep(0.,.5,along)));
      float glow=red*pow(clamp(1.-vU.x*.80,0.,1.),1.2)*(1.-smoothstep(.62,.71,ay)*.75);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;roughnessFactor=mix(roughnessFactor,.55,max(grey,dark));roughnessFactor=mix(roughnessFactor,.09,max(slick,amber));roughnessFactor=mix(roughnessFactor,.4,max(clear,refl));roughnessFactor=mix(roughnessFactor,.5,letters);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-plain);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(vec3(.86,.93,1.)*lit*6.+vec3(1.,.006,.010)*glow*1.0+vec3(1.,.02,.015)*refl*.05+vec3(1.,.25,.01)*amber*.05)*lamp;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-max(plain,red*.9);material.specularColor*=mix(1.,1.3,glass)*(1.-.85*red);');
  };
  return m;
}
// Flat gold covers with a stepped ring and a hollow cone in the middle: 21-inch behind, 18-inch in front.
const cover = (r: number, inner: number) => [[.0005, .806], [.034, .838], [.038, .8405], [inner * .6, .8445], [inner - .003, .8445], [inner - .001, .841], [inner + .001, .841], [inner + .003, .8435], [r - .014, .830], [r - .004, .826], [r, .82]];
const rubber = (r: number, rim: number) => [[rim - .002, .815], [rim + .004, .838], [rim + .016, .850], [r - .045, .851], [r - .022, .842], [r - .006, .826], [r, .80], [r, .65], [r - .012, .62], [rim, .61]];
const lathe = (p: number[][], from = 0, turn = Math.PI * 2) => new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), 96, from, turn);

function Body({ onReady }: { onReady: () => void }) {
  const { g, side, top, tag, name } = use(asked ||= files()), mat = useMemo(() => paint(side, top, name), []), wheels = useMemo(() => [[XR, RR, .352, .272, ARCH_R], [XF, RF, .322, .244, ARCH_F]].map(([x, r, rim, inner, arch]) => ({ x, r, disc: lathe(cover(rim, inner)), tire: lathe(rubber(r, rim)), well: [0, Math.PI].map(a => lathe([[arch + .003, .836], [arch + .003, .5], [0, .5]], a - 1.96, 3.92)), lip: [0, Math.PI].map(a => lathe([[arch + .003, .864], [arch + .003, .83]], a - 1.7, 3.4)) })), []);
  const wing = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([1.085, .864, .800, 1.200, .866, .806, 1.148, .872, .752, 1.176, .893, .789], 3)); g.setIndex([0, 3, 1, 1, 3, 2, 0, 2, 3]); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }, []);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(id); }, []);
  const tagAt = (x: number, z: number, turn: number, lean: number) => <group position={[x, 0, z]} rotation={[Math.PI / 2, turn, 0]}><group rotation-x={lean}><mesh position-z={-.003}><boxGeometry args={[.3088, .1564, .005]} /><meshStandardMaterial color={[.012, .012, .012]} roughness={.5} /></mesh><mesh><planeGeometry args={[.3048, .1524]} /><meshPhysicalMaterial map={tag} emissiveMap={tag} emissive="#fff" emissiveIntensity={.10} roughness={.38} /></mesh></group></group>;
  // The model has x forward and z up; the group below stands it on three.js' floor.
  return <group rotation-x={-Math.PI / 2}>
    <mesh geometry={g} material={mat} /><mesh geometry={g} material={mat} scale-y={-1} />
    {[1, -1].map(s => <mesh key={s} geometry={wing} scale-y={s}><meshPhysicalMaterial color={GOLD} metalness={.82} roughness={.36} clearcoat={1} clearcoatRoughness={.05} side={2} /></mesh>)}
    {wheels.map(w => [1, -1].map(s => <group key={w.x + '' + s} position={[w.x, 0, w.r]} rotation-x={s < 0 ? Math.PI : 0}>
      <mesh geometry={w.disc}><meshPhysicalMaterial color={GOLD} metalness={.75} roughness={.42} clearcoat={.5} clearcoatRoughness={.2} side={2} /></mesh>
      <mesh geometry={w.tire}><meshStandardMaterial color={[.010, .010, .011]} roughness={.62} side={2} /></mesh>
      {[w.well, w.lip].map((g, i) => <mesh key={i} geometry={g[s < 0 ? 1 : 0]}><meshBasicMaterial color={[.0015, .0015, .0015]} side={2} /></mesh>)}</group>))}
    {tagAt(-2.350, .335, -Math.PI / 2, 0)}{tagAt(2.193, .500, Math.PI / 2, 0)}
    <Glow />
  </group>;
}
// The soft light around the bars, cold white in front and red behind.
function Glow() {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(190,215,255,.9)'); g.addColorStop(.18, 'rgba(140,175,255,.32)'); g.addColorStop(.5, 'rgba(110,150,255,.07)'); g.addColorStop(1, 'rgba(90,130,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }, []);
  const mats = useRef<THREE.SpriteMaterial[]>([]), reds = useRef<THREE.SpriteMaterial[]>([]), dir = new THREE.Vector3(), at = new THREE.Vector3(), eye = new THREE.Vector3(), q = new THREE.Quaternion();
  const spots = useMemo(() => [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8].map(y => ({ x: 2.158 - .10 * Math.abs(y / .8) ** 2 - .24 * Math.abs(y / .8) ** 5, y, z: .668 + .02 * Math.abs(y / .8) })), []), root = useRef<THREE.Group>(null);
  useFrame(({ camera }) => { const g = root.current!; g.getWorldQuaternion(q); g.getWorldPosition(at); dir.set(1, 0, 0).applyQuaternion(q); eye.copy(camera.position).sub(at).normalize(); const face = dir.dot(eye); mats.current.forEach(m => { m.opacity = lamp.value * Math.max(0, face) * .2; }); reds.current.forEach(m => { m.opacity = lamp.value * Math.max(0, -face) * .06; }); });
  return <group ref={root}>{spots.map((p, i) => <sprite key={i} position={[p.x + .03, p.y, p.z]} scale={[.62, .5, 1]}><spriteMaterial ref={m => { if (m) mats.current[i] = m; }} map={tex} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} /></sprite>)}
    {[-.6, -.45, -.3, -.15, 0, .15, .3, .45, .6].map((y, i) => <sprite key={y} position={[-2.32 + .06 * (y / .715) ** 2, y, .80]} scale={[.5, .34, 1]}><spriteMaterial ref={m => { if (m) reds.current[i] = m; }} map={tex} color="#ff2a1c" blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} /></sprite>)}</group>;
}

/* Studio: the same softboxes as the still picture, turned into light on the paint */
const BOX: [number[], number[], number, number, number, string][] = [
  [[-.2, 0, 3.4], [-.2, 0, 0], 4.6, .9, 5, '#fff0dc'], [[-3.2, -4.2, 1.9], [0, 0, .7], 5, .6, 8, '#c7e0ff'], [[-6.2, 2.6, 1], [-1.2, .4, .7], 2.2, 1, 16, '#fff0dc'],
  [[1.6, 5.8, 1.5], [.2, 0, .55], 5, 2.6, 2.6, '#fff0dc'], [[2, -5.5, 2.4], [.4, 0, .6], 4, .5, 3, '#c7e0ff'],
  [[-.6, -5.6, 1.5], [-.2, 0, .55], 5, 2.2, 1.9, '#fff0dc'], [[-7, -.6, 1.7], [-1.6, 0, .7], 4.4, 1.5, 5.5, '#fff4e6'], [[0, 0, 5], [0, 0, 0], 7, 4, .7, '#fff4e6']];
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
    if (nose.current) nose.current.intensity = 1 + 2 * k;
    const st = spin.current!, idle = st.touched ? 0 : Math.sin(Math.max(0, t - 2.2) * .28) * .16 - look.current[0] * .1; yaw.current += (st.to + idle - yaw.current) * (1 - Math.exp(-dt * (st.held ? 14 : 3.2)));
    // Seen from the side the car is longer, so it steps back to stay in the picture.
    const side = Math.max(0, (Math.abs(Math.sin(.671 - yaw.current)) - .62) / .38); car.current.rotation.y = yaw.current; car.current.scale.setScalar(1 - .2 * side); car.current.position.set(-.42 * side, 0, -.52 * side);
  });
  useEffect(() => { nose.current?.lookAt(1.8, .45, 0); }, []);
  return <><Studio /><fog attach="fog" args={['#08090B', 9.5, 17]} /><rectAreaLight ref={nose} position={[7.5, .7, .4]} width={3.4} height={.7} color="#ffe3bd" intensity={0} /><group ref={car}><Suspense fallback={null}><Body onReady={() => { ready.current = true; onReady(); }} /></Suspense></group>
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
