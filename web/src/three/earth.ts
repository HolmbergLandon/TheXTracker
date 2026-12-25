// The Earth: day and night photos joined along the real edge of night, moving clouds, sea glint and a thin sky.
import * as THREE from 'three';
import { power } from '../lib/store';

const small = power === 'full' ? '' : '-s', file = (n: string) => `img/earth/${n}${small}.webp`;
let textures: Promise<THREE.Texture[]> | null = null;
export const earthTextures = () => textures ||= Promise.all(['day', 'night', 'clouds'].map(n => new THREE.TextureLoader().loadAsync(file(n)))).then(a => { a.forEach((t, i) => { if (i < 2) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; }); return a; });

// Where the sun stands over right now, as a direction in the globe's own frame.
export function sunNow(d = new Date()) {
  const n = +d / 864e5 - 10957.5, r = Math.PI / 180, g = (357.529 + .98560028 * n) * r, l = (280.459 + .98564736 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r, dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), gmst = (18.697374558 + 24.06570982441908 * n) % 24 * 15 * r;
  return place(dec / r, (ra - gmst) / r);
}
// Latitude and longitude to a point on the globe. Longitude 0 looks along +z, as three.js wraps a picture round a sphere turned by -90 degrees.
export function place(lat: number, lon: number, r = 1) { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)).multiplyScalar(r); }

export function earthMaterial([day, night, mix]: THREE.Texture[], sun: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: { day: { value: day }, night: { value: night }, mix_: { value: mix }, sun: { value: sun }, time: { value: 0 }, lights: { value: 1 }, near: { value: 0 } },
    vertexShader: 'varying vec2 vUv;varying vec3 vN;varying vec3 vM;varying vec3 vW;void main(){vUv=uv;vN=normalize(position);vM=mat3(modelMatrix)*position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vUv;varying vec3 vN;varying vec3 vM;varying vec3 vW;uniform sampler2D day;uniform sampler2D night;uniform sampler2D mix_;uniform vec3 sun;uniform float time;uniform float lights;uniform float near;
      void main(){
        vec3 n=normalize(vN),wn=normalize(vM),v=normalize(cameraPosition-vW);vec2 uv=vUv;vec4 m=texture2D(mix_,uv);float cloud=smoothstep(.18,1.,texture2D(mix_,uv+vec2(time*.00035,0.)).b)*(1.-near*.72);
        float e=.0012;vec2 slope=vec2(texture2D(mix_,uv+vec2(e,0.)).r-texture2D(mix_,uv-vec2(e,0.)).r,texture2D(mix_,uv+vec2(0.,e)).r-texture2D(mix_,uv-vec2(0.,e)).r);
        vec3 east=normalize(vec3(n.z,0.,-n.x)),north=cross(n,east);vec3 bn=normalize(n-(east*slope.x+north*slope.y)*1.6);
        float raw=dot(n,sun),lit=clamp(dot(bn,sun)*1.15+.04,0.,1.),dayness=smoothstep(-.10,.22,raw);
        vec3 c=texture2D(day,uv).rgb;float land=smoothstep(.25,.6,m.g);float grey=dot(c,vec3(.3,.59,.11));c=mix(mix(vec3(grey),c,.5)*vec3(.42,.62,.80),mix(vec3(grey),c,.70)*vec3(1.08,1.02,.98),land);
        float glint=pow(max(0.,dot(reflect(-sun,n),v)),110.)*(1.-land)*(1.-cloud);
        vec3 d=c*(lit*1.45+.02)+vec3(1.,.82,.58)*glint*.5*dayness*(1.-near*.6);d=mix(d,vec3(1.)*(lit*1.12+.02),cloud*.86);
        vec3 dusk=vec3(1.,.42,.16)*smoothstep(-.12,.02,raw)*smoothstep(.2,.02,raw);d+=dusk*.11;
        vec3 k=texture2D(night,uv).rgb;vec3 nite=k*k*vec3(3.4,2.7,1.9)*lights*(1.-near*.62)*(1.-cloud*.55)+vec3(.006,.010,.02);
        vec3 col=mix(nite,d,dayness);float rim=pow(1.-max(0.,dot(wn,v)),3.2);col=mix(col,vec3(.30,.58,1.),rim*(.10+.72*dayness)*.8);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
// The glow of the air, seen past the edge of the planet.
export const skyMaterial = (sun: THREE.Vector3) => new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { sun: { value: sun }, power: { value: 1 } },
  vertexShader: 'varying vec3 vN;varying vec3 vM;varying vec3 vW;void main(){vN=normalize(position);vM=mat3(modelMatrix)*position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `varying vec3 vN;varying vec3 vM;varying vec3 vW;uniform vec3 sun;uniform float power;void main(){vec3 n=normalize(vN),wn=normalize(vM),v=normalize(cameraPosition-vW);float f=pow(clamp(-dot(wn,v)/.40,0.,1.),4.),d=dot(n,sun),lit=smoothstep(-.18,.5,d);vec3 c=mix(vec3(.16,.30,.62),vec3(.26,.55,1.),smoothstep(-.12,.28,d));gl_FragColor=vec4(c*f*(.10+.80*lit)*power,1.);}`
});
// A sphere whose picture lines up with place().
export const earthGeometry = (n: number) => new THREE.SphereGeometry(1, n, n / 2).rotateY(-Math.PI / 2);
export function stars(n = 1400, r = 60) {
  const p = new Float32Array(n * 3), s = new Float32Array(n); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z); p.set([q * Math.cos(a) * r, z * r, q * Math.sin(a) * r], i * 3); s[i] = rnd() ** 5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); return g;
}
export const starMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { show: { value: 1 }, dpr: { value: Math.min(devicePixelRatio, 2) } }, vertexShader: 'attribute float s;varying float b;uniform float dpr;void main(){b=.18+s*.82;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(1.1+s*1.8)*dpr;}', fragmentShader: 'varying float b;uniform float show;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.86,.92,1.),smoothstep(.5,.1,d)*b*show);}' });
