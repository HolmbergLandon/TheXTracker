// Home: the Earth as it is lit at this minute, with every Starlink satellite, SpaceX's launch pads and the robotaxi cities.
import { Suspense, use, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { D, type Row, num, plural } from '../lib/core';
import { power } from '../lib/store';
import { Cite, Figure, More } from '../ui/kit';
import { padCount, thisYear } from '../features/launches';
import { Story, useStory } from './story';
import { earthGeometry, earthMaterial, earthTextures, place, skyMaterial, starMaterial, stars, sunNow } from './earth';

/* Starlink flies in shells: height in km, tilt in degrees, and its share of the fleet. The shares are rough, and the note says so. */
const SHELLS = [[485, 53, .5], [480, 43, .33], [560, 97.6, .07], [570, 70, .1]];
function Satellites({ n, story }: { n: number; story: ReturnType<typeof useStory> }) {
  const draw = power === 'full' ? n : n, { g, m } = useMemo(() => {
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, orbit = new Float32Array(draw * 4); let i = 0;
    SHELLS.forEach(([h, tilt, share], k) => { const end = k === SHELLS.length - 1 ? draw : i + Math.round(draw * share), count = end - i, planes = Math.round(Math.sqrt(count) * 1.1); for (let j = 0; i < end; i++, j++) { const plane = j % planes; orbit.set([plane / planes * Math.PI * 2 + k * .7, tilt * Math.PI / 180, (Math.floor(j / planes) / Math.ceil(count / planes) + plane * .37) * Math.PI * 2 + rnd() * .03, 1 + h / 6371], i * 4); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(draw * 3), 3)); g.setAttribute('orbit', new THREE.BufferAttribute(orbit, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, show: { value: 1 }, grow: { value: 0 }, dpr: { value: 1 } },
      vertexShader: 'attribute vec4 orbit;uniform float time;uniform float dpr;uniform float grow;varying float vA;void main(){float a=orbit.z+time*.011;vec3 p=vec3(cos(a),sin(a)*sin(orbit.y),-sin(a)*cos(orbit.y));float c=cos(orbit.x),s=sin(orbit.x);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)*(1.+(orbit.w-1.)*grow);vec4 v=modelViewMatrix*vec4(p,1.);vA=smoothstep(0.,1.,grow);gl_Position=projectionMatrix*v;gl_PointSize=clamp(5.2/-v.z,1.1,3.2)*dpr;}',
      fragmentShader: 'uniform float show;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.66,.79,1.),smoothstep(.5,.12,d)*show*vA*.95);}' });
    return { g, m };
  }, [n]);
  useFrame(({ clock, gl }) => { const u = m.uniforms; u.time.value = clock.elapsedTime; u.dpr.value = gl.getPixelRatio(); u.grow.value += (1 - u.grow.value) * .03; u.show.value = Math.max(.1, 1 - story.at.current * .95); });
  return <points geometry={g} material={m} />;
}
const LINES = async () => { const s = await fetch('map/states.json').then(r => r.json()), p: number[] = []; const ring = (r: number[][]) => { for (let i = 1; i < r.length; i++) { const a = place(r[i - 1][1], r[i - 1][0], 1.0012), b = place(r[i][1], r[i][0], 1.0012); p.push(a.x, a.y, a.z, b.x, b.y, b.z); } }; s.features.forEach((f: Row) => { const c = f.geometry.coordinates; (f.geometry.type === 'Polygon' ? [c] : c).flat().forEach(ring); }); return new Float32Array(p); };
let lines: Promise<Float32Array> | null = null;
function Borders({ story }: { story: ReturnType<typeof useStory> }) {
  const at = use(lines ||= LINES()), mat = useRef<THREE.LineBasicMaterial>(null);
  useFrame(() => { mat.current!.opacity = Math.min(1, Math.max(0, story.at.current - .3) * 1.4) * .3; });
  return <lineSegments><bufferGeometry><bufferAttribute attach="attributes-position" args={[at, 3]} /></bufferGeometry><lineBasicMaterial ref={mat} color="#cfe0ff" transparent opacity={0} depthWrite={false} /></lineSegments>;
}

/* What stands on the ground: beams over the launch areas, rings in the cities */
type Spot = { name: string; n?: string; lat: number; lon: number; h: number; step: number; side: 'left' | 'right'; dy?: number; live: boolean };
function spots(): Spot[] {
  const pads = D.launch_sites as Row[], area = (id: string, name: string, side: 'left' | 'right'): Spot => { const here = pads.filter(p => (id === 'florida' ? p.lon > -82 : id === 'vandenberg' ? p.lon < -118 : p.id.startsWith(id))), n = here.reduce((a, p) => a + padCount(p.id), 0); return { name, n: plural(n, 'launch', 'launches'), lat: here[0].lat, lon: here[0].lon, h: .05 + Math.sqrt(n) * .026, step: 1, side, live: n > 0 }; };
  const left = ['Fort Worth', 'Austin', 'San Antonio', 'Tampa'], dy: Record<string, number> = { Dallas: -7, 'Fort Worth': -4, Austin: -8, 'San Antonio': 9, Houston: 6, Orlando: -7, Miami: 6 };
  return [area('florida', 'Florida', innerWidth < 900 ? 'left' : 'right'), area('vandenberg', 'Vandenberg', innerWidth < 900 ? 'right' : 'left'), area('starbase', 'Starbase', innerWidth < 900 ? 'left' : 'right'), ...D.robotaxi.cities.filter((c: Row) => c.status !== 'announced').map((c: Row): Spot => ({ name: c.name.replace('San Francisco ', ''), lat: c.lat, lon: c.lon, h: 0, step: 2, side: left.includes(c.name) ? 'left' : 'right', dy: dy[c.name], live: c.status === 'driverless' }))];
}
const beamMat = (c: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { c: { value: new THREE.Color(c) }, show: { value: 0 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 c;uniform float show;void main(){gl_FragColor=vec4(c*(1.6-h),(1.-h)*show);}' });
const ringMat = (c: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { c: { value: new THREE.Color(c) }, show: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float show;uniform float t;void main(){float r=length(u),core=smoothstep(.2,.13,r),w=fract(t),wave=smoothstep(.10,0.,abs(r-.2-w*.75))*(1.-w)*.8;gl_FragColor=vec4(c*1.5,(core+wave)*show);}' });
function Marks({ story, labels }: { story: ReturnType<typeof useStory>; labels: React.RefObject<(HTMLElement | null)[]> }) {
  const all = useMemo(spots, []), v = useMemo(() => new THREE.Vector3(), []), items = useMemo(() => all.map((s, i) => { const at = place(s.lat, s.lon, 1.001), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), at.clone().normalize()), qz = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), at.clone().normalize()), color = s.step === 1 ? '#ffd27a' : s.live ? '#7ea0ff' : '#b7c2d0'; return { s, at, q, qz, beam: s.h ? beamMat(color) : null, ring: ringMat(color), phase: i * .23 }; }), []), show = useRef(all.map(() => 0));
  useFrame(({ camera, clock, size }, dt) => {
    items.forEach(({ s, at, beam, ring, phase }, i) => {
      const want = Math.abs(story.at.current - s.step) < .5 ? 1 : 0, k = show.current[i] += (want - show.current[i]) * (1 - Math.exp(-dt * 7)); ring.uniforms.show.value = k; ring.uniforms.t.value = clock.elapsedTime * .45 + phase; if (beam) beam.uniforms.show.value = k;
      const el = labels.current[i]; if (!el) return; v.copy(at).multiplyScalar(1 + s.h * .5); const facing = at.dot(camera.position) / at.length() > 1.02; v.project(camera);
      el.style.opacity = facing ? String(Math.max(0, k * 1.2 - .2)) : '0'; el.style.transform = `translate(${((v.x + 1) / 2 * size.width).toFixed(1)}px,${((1 - v.y) / 2 * size.height + (s.dy || 0)).toFixed(1)}px)`;
    });
  });
  return <>{items.map(({ s, at, q, qz, beam, ring }, i) => <group key={i} position={at}>{beam ? <mesh quaternion={q} material={beam}><cylinderGeometry args={[.0028, .0045, s.h, 12, 1, true]} onUpdate={(g: any) => { if (!g.userData.up) { g.translate(0, s.h / 2, 0); g.userData.up = 1; } }} /></mesh> : null}<mesh quaternion={qz} material={ring}><planeGeometry args={s.step === 1 ? [.085, .085] : [.046, .046]} /></mesh></group>)}</>;
}

// Where the camera stands at each step: latitude, longitude, distance, and how far the globe sits to the side.
const VIEW = [[18, -72, 3.35], [28, -98.5, 2.36], [30, -95.5, 2.1]], TALL = [[14, -84, 5.4], [30, -98.5, 4.1], [30.5, -97, 2.12]];
function Scene({ story, labels }: { story: ReturnType<typeof useStory>; labels: React.RefObject<(HTMLElement | null)[]> }) {
  const tex = use(earthTextures()), sun = useMemo(() => sunNow(), []), mat = useMemo(() => earthMaterial(tex, sun), []), sky = useMemo(() => skyMaterial(sun), []), geo = useMemo(() => earthGeometry(power === 'full' ? 128 : 96), []), at = useRef<number[] | null>(null), look = useRef([0, 0]), { size, gl } = useThree(), dots = useMemo(() => ({ g: stars(), m: starMaterial() }), []);
  useEffect(() => { const id = setInterval(() => sun.copy(sunNow()), 3e4), move = (e: PointerEvent) => { if (e.pointerType === 'mouse') look.current = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; }; addEventListener('pointermove', move, { passive: true }); gl.domElement.dataset.ready = '1'; return () => { clearInterval(id); removeEventListener('pointermove', move); }; }, []);
  useFrame(({ camera, clock }, dt) => {
    dt = Math.min(dt, .25); const c = camera as THREE.PerspectiveCamera, tall = size.width < 900, V = tall ? TALL : VIEW, p = story.at.current, i = Math.min(V.length - 2, Math.floor(p)), f = p - i, e = f * f * (3 - 2 * f), want = V[i].map((a, k) => a + (V[i + 1][k] - a) * e);
    want[1] += look.current[0] * 9 / (1 + p) + (1 - Math.min(1, p)) * Math.sin(clock.elapsedTime * .05) * 10; want[0] -= look.current[1] * 6 / (1 + p);
    at.current ||= [want[0] - 6, want[1] - 50, want[2] + 1.6]; const s = 1 - Math.exp(-dt * 3.4); want.forEach((a, k) => { at.current![k] += (a - at.current![k]) * s; });
    c.position.copy(place(at.current[0], at.current[1], at.current[2])); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); const W = size.width, H = size.height; c.setViewOffset(W, H, tall ? 0 : -W * .17, tall ? H * .16 : 0, W, H); c.updateProjectionMatrix();
    mat.uniforms.time.value = clock.elapsedTime; mat.uniforms.near.value = Math.min(1, Math.max(0, p - .2)); mat.uniforms.lights.value = 1 + Math.min(1, p) * .25;
  });
  return <><points geometry={dots.g} material={dots.m} /><mesh geometry={geo} material={mat} /><mesh geometry={geo} material={sky} scale={1.09} /><Satellites n={D.scale.satellites.starlink} story={story} /><Suspense fallback={null}><Borders story={story} /></Suspense><Marks story={story} labels={labels} /></>;
}

export default function Globe() {
  const story = useStory(3), labels = useRef<(HTMLElement | null)[]>([]), sat = D.scale.satellites, all = useMemo(spots, []), on = D.robotaxi.cities.filter((c: Row) => c.status !== 'announced') as Row[], free = on.filter(c => c.status === 'driverless').length, now = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  return <Story id="now" name="Right now" story={story} cls="globestage" beats={[
    { title: 'Overhead', big: <Figure>{num(sat.starlink)}</Figure>, label: 'Starlink satellites in orbit', body: <>That is {Math.round(sat.starlink / sat.active * 100)}% of every working satellite there is. <Cite id={sat.src} asOf={sat.as_of} /></> },
    { title: 'On the pad', big: <Figure>{num(D.launches.counts.total)}</Figure>, label: `SpaceX launches in ${thisYear()}`, body: <>The taller the beam, the more rockets have left from there. <More href="#sites">Open the SpaceX map</More></> },
    { title: 'On the road', big: on.length, label: 'areas with Tesla robotaxis', body: <>{free} of them run with nobody at the wheel. <More href="#robotaxi-where">Find your city</More></> }
  ]} note={<>Day and night as they are at {now}. The number of satellites is real, their positions are approximate. Earth: <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> from NASA imagery, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</>}>
    <Canvas frameloop={story.on ? 'always' : 'never'} dpr={[1, power === 'full' ? 2 : 1.5]} camera={{ fov: 38, near: .05, far: 200, position: [0, 0, 6] }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.setClearColor('#05070B'); gl.toneMapping = THREE.ACESFilmicToneMapping; }}><Suspense fallback={null}><Scene story={story} labels={labels} /></Suspense></Canvas>
    {all.map((s, i) => <span key={i} ref={e => { labels.current[i] = e; }} className={`tag3d ${s.side}`}><b>{s.name}</b>{s.n ? <small>{s.n}</small> : null}</span>)}
  </Story>;
}
