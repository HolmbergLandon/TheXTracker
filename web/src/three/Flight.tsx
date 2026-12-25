// One Starship flight, told by scrolling: the pad, liftoff, hot staging, the booster catch, orbit and the ship catch.
// Everything on screen is worked out from a single number, the scroll position p, so it runs backwards as well as forwards.
import { Suspense, use, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { D, day } from '../lib/core';
import { power } from '../lib/store';
import { Cite } from '../ui/kit';
import { Story, useStory } from './story';
import { earthGeometry, earthMaterial, earthTextures, skyMaterial, starMaterial, stars } from './earth';
import { BOOSTER, TOWER, arm, boosterBody, boosterEngines, chines, cloudMaterial, dark, engine, flameGeometry, flameMaterial, flaps, gridFins, hotRing, mount, puffs, shipEngines, shipHalf, skyDome, smokeMaterial, steel, tiles, tower } from './rocket';

const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BASE = 1.95, SHIPBASE = 4, HOLD = .9, ARMS = 8.35;
// Camera: step, where it stands, where it looks.
const SHOTS = [[0, 16.5, 3.2, 23.5, 0, 7.5, 0], [.8, 11, 1.2, 16, 0, 6.2, 0], [1.1, 13, 1.3, 21, 0, 7.4, 0], [1.6, 15, 4, 24, 0, 5.4, 0], [2, 13, 9.5, 19, 0, 7.6, 0], [2.22, 13, 8.8, 20, 0, 9, 0], [2.5, 14, 6, 21, 0, 5.4, 0], [2.75, 14, 3, 22, 0, 5.4, 0], [3, 11.5, 6.4, 18, -.6, 5.6, 0], [3.47, 9.5, 8.4, 15, -.6, 5.8, 0]];
const ORBIT = [[3.47, 6.4, 2, 9.6, .4, -.1, 0], [4, 3.4, 2.4, 8.6, .2, -.1, 0], [4.5, -3, 1.7, 8.8, 0, -.1, 0]], HOME = [[4.5, 14, 3, 21, 0, 6, 0], [5, 11, 5.6, 17.4, -.6, 6, 0]];
const between = (k: number[][], p: number) => { let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++; const f = Math.max(0, Math.min(1, (p - k[i][0]) / (k[i + 1][0] - k[i][0]))); return k[i].map((a, j) => a + (k[i + 1][j] - a) * f); };
const height = (p: number) => p < 1 ? 0 : p < 2.5 ? 72 * Math.pow((p - 1) / 1.1, 2.3) : p < 3.47 ? HOLD + 58 * Math.pow(1 - sm(2.5, 3, p), 1.5) : p < 4.5 ? 0 : HOLD + 24 * Math.pow(1 - sm(4.45, 4.96, p), 1.4);

function Flame({ on, length, width, thin }: { on: React.RefObject<number[]>; length: number; width: number; thin?: boolean }) {
  const g = useMemo(flameGeometry, []), m = useMemo(() => [flameMaterial(false), flameMaterial(true)], []), root = useRef<THREE.Group>(null), lamp = useRef<THREE.PointLight>(null);
  // on: how hard the engines burn, how thin the air is, and how long the flame is
  useFrame(({ clock }) => { const [k, air, l] = on.current!; root.current!.visible = k > .003; m.forEach(x => { x.uniforms.on.value = k; x.uniforms.thin.value = air; x.uniforms.t.value = clock.elapsedTime; }); root.current!.scale.set(width * (.55 + .45 * Math.min(1, k * 1.4)), length * l, width * (.55 + .45 * Math.min(1, k * 1.4))); lamp.current!.intensity = k * (thin ? 60 : 260) * (1 - air * .8) * (1 + Math.sin(clock.elapsedTime * 47) * .06); });
  return <><group ref={root}><mesh geometry={g} material={m[0]} /><mesh geometry={g} material={m[1]} scale={[.62, .74, .62]} /></group><pointLight ref={lamp} position={[0, -.9, 0]} color="#ffb067" distance={26} decay={1.6} /></>;
}
function Ship() {
  const parts = useMemo(() => ({ steel: shipHalf(-Math.PI / 2 + Math.PI, Math.PI), tile: shipHalf(-Math.PI / 2, Math.PI), flaps: flaps(), engines: shipEngines(), a: steel(29), b: tiles(11, 32) }), []);
  return <><mesh geometry={parts.steel} material={parts.a} /><mesh geometry={parts.tile} material={parts.b} /><mesh geometry={parts.flaps} material={dark} /><mesh geometry={parts.engines} material={engine} /></>;
}
function Booster() {
  const parts = useMemo(() => ({ body: boosterBody(), ring: hotRing(), fins: gridFins(), chines: chines(), engines: boosterEngines(), a: steel(38) }), []);
  return <><mesh geometry={parts.body} material={parts.a} /><mesh geometry={parts.ring} material={dark} /><mesh geometry={parts.fins} material={dark} /><mesh geometry={parts.chines} material={parts.a} /><mesh geometry={parts.engines} material={engine} /></>;
}
function Ground({ arms }: { arms: React.RefObject<(THREE.Object3D | null)[]> }) {
  const parts = useMemo(() => ({ tower: tower(), mount: mount(), arm: [arm(1), arm(-1)] }), []);
  const soil = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#6b5f55'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const v = Math.random(); x.fillStyle = `rgba(${v > .5 ? '150,135,118' : '40,36,34'},${Math.random() * .13})`; const r = 2 + Math.random() * 26; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, r * 2, r, 0, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(32, 32); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  return <><mesh rotation-x={-Math.PI / 2}><circleGeometry args={[380, 96]} /><meshStandardMaterial map={soil} roughness={1} color="#5a5450" /></mesh><mesh rotation-x={-Math.PI / 2} position-y={.02}><circleGeometry args={[5.5, 64]} /><meshStandardMaterial color="#3b3a3b" roughness={.85} /></mesh>
    <mesh geometry={parts.mount} material={dark} /><mesh geometry={parts.tower} material={dark} />{[1, -1].map((s, i) => <group key={s} position={[TOWER.x + TOWER.w, ARMS, s * .62]} ref={e => { arms.current![i] = e; }}><mesh geometry={parts.arm[i]} material={dark} /></group>)}</>;
}
// Flat satellites leaving the ship one after another.
function Sats({ p }: { p: React.RefObject<number> }) {
  const ref = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => { for (let i = 0; i < 24; i++) { const t = Math.max(0, p.current! - 3.62 - i * .032); m.position.set(-.55 - t * (2.4 + i * .05), .42 + Math.min(.5, t * 3) + t * .55, .1 + Math.sin(i * 2.4) * t * .5); m.rotation.set(t * Math.sin(i) * .7, t * .5, t * Math.cos(i * 1.7) * .5); m.scale.setScalar(t > 0 ? 1 : 0); m.updateMatrix(); ref.current!.setMatrixAt(i, m.matrix); } ref.current!.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, 24]} frustumCulled={false}><boxGeometry args={[.36, .02, .22]} /><meshStandardMaterial color="#c9ced6" metalness={.9} roughness={.3} /></instancedMesh>;
}
function Orbit({ p }: { p: React.RefObject<number> }) {
  const tex = use(earthTextures()), sun = useMemo(() => new THREE.Vector3(-.5, .62, .6).normalize(), []), geo = useMemo(() => earthGeometry(128), []), mat = useMemo(() => earthMaterial(tex, sun), []), sky = useMemo(() => skyMaterial(sun), []), globe = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { const g = globe.current!; g.rotation.set(1.05, 0, .35 + (p.current! - 4) * .22 + clock.elapsedTime * .002); sun.set(-.45, .7, .55).normalize().applyQuaternion(g.quaternion.clone().invert()); mat.uniforms.time.value = clock.elapsedTime; });
  return <><mesh ref={globe} geometry={geo} material={mat} scale={46} position={[0, -48.6, -14]}><mesh geometry={geo} material={sky} scale={1.035} /></mesh></>;
}

function Scene({ story, veil }: { story: ReturnType<typeof useStory>; veil: React.RefObject<HTMLDivElement | null> }) {
  const p = useRef(0), arms = useRef<(THREE.Object3D | null)[]>([]), world = useRef<THREE.Group>(null), ground = useRef<THREE.Group>(null), booster = useRef<THREE.Group>(null), ship = useRef<THREE.Group>(null), orbit = useRef<THREE.Group>(null), orbiter = useRef<THREE.Group>(null), sun = useRef<THREE.DirectionalLight>(null), fill = useRef<THREE.HemisphereLight>(null);
  const bf = useRef([0, 0, 1]), sf = useRef([0, 0, 1]), eye = useRef<number[] | null>(null), side = useRef(''), { scene, gl } = useThree(), fog = useMemo(() => new THREE.Fog('#a8816a', 20, 95), []);
  const parts = useMemo(() => ({ sky: skyDome(), smoke: smokeMaterial(), clouds: cloudMaterial(), sg: puffs(power === 'full' ? 260 : 150), cg: puffs(46), dots: stars(1600, 90), dm: starMaterial() }), []);
  useFrame(({ camera, clock, size }, dt) => {
    dt = Math.min(dt, .4); const target = story.at.current, jump = Math.abs(target - p.current) > 1.3; p.current += (target - p.current) * (jump ? 1 : 1 - Math.exp(-dt * 6)); const q = p.current, inOrbit = q > 3.47 && q < 4.5, home = q >= 4.5;
    const H = height(q), alt = home ? 0 : sm(1.2, 2.05, q) * (1 - sm(2.48, 2.82, q));
    world.current!.visible = !inOrbit; orbit.current!.visible = inOrbit; ground.current!.position.y = -H; ground.current!.visible = H < 48; scene.fog = !inOrbit && alt < .9 ? fog : null; fog.near = 18 + H; fog.far = 110 + H * 2.6; const haze = sm(.05, .7, alt); fog.color.setRGB(.46 - .33 * haze, .31 - .06 * haze, .225 + .2 * haze);
    /* The booster */
    const b = booster.current!; b.visible = q < 3.47; b.rotation.z = -Math.PI * 2 * sm(2.12, 2.74, q); const lift = 3.4, turn = b.rotation.z; b.position.set(Math.sin(turn) * lift, BASE + lift - Math.cos(turn) * lift, 0);
    const back = q > 2.18 && q < 2.5 ? .5 * sm(2.2, 2.26, q) * (1 - sm(2.42, 2.5, q)) : 0, land = .62 * sm(2.62, 2.72, q) * (1 - sm(2.965, 2.995, q)), up = sm(.86, .97, q) * (1 - sm(2.02, 2.08, q));
    bf.current = [q < 2.15 ? up : back + land, alt, q < 2.15 ? 1 + alt * 1.5 : back ? 1.1 : .55];
    /* The ship */
    const s = ship.current!; s.visible = home || q < 2.62; const away = Math.max(0, q - 2.005); s.position.set(home ? 0 : away * away * 5, home ? SHIPBASE : BASE + BOOSTER + 46 * away ** 1.8, 0); s.rotation.z = home ? 0 : -away * .28; s.rotation.y = -1.3;
    sf.current = home ? [.42 * (1 - sm(4.95, 4.985, q)), 0, .62] : [sm(1.965, 2.0, q), 1, 1.5];
    /* The arms */
    const shut = home ? sm(4.8, 4.97, q) : q < 2 ? .1 : sm(2.82, 2.985, q); arms.current.forEach((a, i) => { if (a) { a.rotation.y = (i ? -1 : 1) * (.097 - (1 - shut) * .62); a.position.y = home || q > 2 ? ARMS : 9.6; } });
    /* Smoke, clouds, sky, light */
    const u = parts.smoke.uniforms, dpr = gl.getPixelRatio(), cam = camera as THREE.PerspectiveCamera, scale = size.height * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); u.t.value = clock.elapsedTime; u.scale.value = scale; u.on.value = home ? .3 * sm(4.75, 4.92, q) * (1 - sm(4.985, 5.0, q) * .5) : Math.max(sm(.86, 1.0, q) * (1 - sm(1.28, 1.7, q)), .3 * sm(2.8, 2.92, q) * (1 - sm(3.02, 3.3, q))); u.fire.value = q < 1.4 ? sm(.86, .95, q) * (1 - sm(1.05, 1.35, q)) : 0;
    const c = parts.clouds.uniforms; c.scale.value = scale; c.drop.value = H; c.on.value = home ? .0 : (q < 2 ? sm(1.15, 1.35, q) * (1 - sm(1.8, 1.95, q)) : sm(2.55, 2.62, q) * (1 - sm(2.75, 2.85, q)));
    parts.sky.uniforms.alt.value = alt; parts.dm.uniforms.show.value = inOrbit ? 1 : alt * .8; scene.environmentIntensity = inOrbit ? .3 : 1.05 - alt * .45; sun.current!.intensity = inOrbit ? 3.4 : 3; sun.current!.position.set(inOrbit ? -9 : 15, inOrbit ? 14 : 6, inOrbit ? 11 : inOrbit ? 6 : 4); fill.current!.intensity = inOrbit ? .12 : .7 - alt * .4;
    const o = orbiter.current!; o.rotation.set(0, 0, Math.PI / 2 + .05); o.position.set(2.4 - (q - 4) * .7, .05, 0);
    /* Camera. A cut between ground and orbit happens behind a short black veil. */
    const now = inOrbit ? 'o' : home ? 'h' : 'g', want = between(inOrbit ? ORBIT : home ? HOME : SHOTS, q).slice(1), tall = size.width < 900; if (tall) for (let i = 0; i < 3; i++) want[i] = want[i + 3] + (want[i] - want[i + 3]) * (inOrbit ? 1.25 : 1.32);
    if (!eye.current || side.current !== now || jump) eye.current = want.slice(); side.current = now; const k = 1 - Math.exp(-dt * 7); want.forEach((a, i) => { eye.current![i] += (a - eye.current![i]) * k; });
    const e = eye.current, shake = inOrbit ? 0 : (bf.current[0] * (1 - alt) * (q < 1.6 ? 1 : .3)) * .035, T = clock.elapsedTime; cam.position.set(e[0] + Math.sin(T * 61) * shake + Math.sin(T * .23) * .18, e[1] + Math.sin(T * 53 + 1) * shake + Math.sin(T * .31) * .1, e[2]); cam.lookAt(e[3], e[4], e[5]);
    cam.setViewOffset(size.width, size.height, tall ? 0 : -size.width * .13, tall ? size.height * .15 : 0, size.width, size.height); cam.updateProjectionMatrix();
    if (veil.current) veil.current.style.opacity = String(Math.min(1, Math.max(0, 1.25 - Math.min(Math.abs(q - 3.47), Math.abs(q - 4.5)) * 16)));
  });
  return <>
    <hemisphereLight ref={fill} args={['#9db6e6', '#6b4f3c', .7]} /><directionalLight ref={sun} color="#ffdcb0" intensity={3} position={[15, 6, 4]} />
    <Environment frames={1} resolution={256}><mesh scale={40} material={skyDome()}><sphereGeometry args={[1, 48, 24]} /></mesh><Lightformer form="rect" position={[14, 7, 5]} target={[0, 5, 0]} scale={[3, 22, 1]} intensity={5} color="#ffe2bd" /><Lightformer form="rect" position={[-12, 8, 8]} target={[0, 5, 0]} scale={[2, 22, 1]} intensity={1.6} color="#bcd2ff" /></Environment>
    <points geometry={parts.dots} material={parts.dm} />
    <group ref={world}><mesh scale={150} material={parts.sky} renderOrder={-2}><sphereGeometry args={[1, 48, 32]} /></mesh>
      <group ref={ground}><Ground arms={arms} /><points geometry={parts.sg} material={parts.smoke} renderOrder={3} /></group><points geometry={parts.cg} material={parts.clouds} renderOrder={4} frustumCulled={false} />
      <group ref={booster}><Booster /><Flame on={bf} length={6.8} width={.95} /></group><group ref={ship}><Ship /><Flame on={sf} length={3.6} width={.8} thin /></group></group>
    <group ref={orbit} visible={false}><Suspense fallback={null}><Orbit p={p} /></Suspense><group ref={orbiter}><group rotation-y={2.1}><Ship /></group></group><Sats p={p} /></group>
  </>;
}

export default function Flight() {
  const story = useStory(6), veil = useRef<HTMLDivElement>(null), f = D.spacex.starship.find((x: any) => x.n === 16);
  return <Story id="flight" name="How a Starship flies" story={story} cls="flightstage" beats={[
    { title: 'On the pad', big: '124 m', label: 'tall, ship and booster together', body: <>33 engines under the booster, six more under the ship. This is how Flight 16 went. <Cite id="spacex-starship" /></> },
    { title: 'Liftoff', big: '33', label: 'engines lit at once', body: <>Booster 23 and Ship 43 left Starbase, Texas, on {day(f.date)}. <Cite id="spaceq-f16" /></> },
    { title: 'Hot staging', big: '2.5 min', label: 'after liftoff', body: 'The ship lights its own engines while it still sits on the booster, then pulls away. The booster turns round.' },
    { title: 'The booster catch', big: '6.5 min', label: 'after liftoff', body: 'Booster 23 is back where it started. It has no legs, so two steel arms on the tower catch it.' },
    { title: 'In orbit', big: '24', label: 'Starlink satellites let go', body: 'Ship 43 goes round the Earth about 15 times.' },
    { title: 'The ship catch', big: '22.5 h', label: 'after liftoff', body: <>Ship 43 comes down to the same tower. It was the first flight where both halves were caught. <Cite id={f.src} /></> }
  ]} note="Drawn live from 3D models made for this site, not SpaceX footage. Heights, speeds and light are not exact.">
    <Canvas frameloop={story.on ? 'always' : 'never'} dpr={[1, power === 'full' ? 1.75 : 1.5]} camera={{ fov: 42, near: .1, far: 400, position: [10, 4, 15] }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .95; gl.setClearColor('#020306'); }}><Scene story={story} veil={veil} /></Canvas>
    <div className="veil" ref={veil} />
  </Story>;
}
