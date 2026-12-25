// To scale: one mark for every single thing behind a big number, so its size can be seen.
import { useEffect, useRef, type ReactNode } from 'react';
import { D, IMG, type Row, coverage, day, fmt1, lastOf, localDay, milesNow, num, qName, quarterDays, shortDay, still, tone } from '../lib/core';
import { css, useSeen, useTheme } from '../lib/store';
import { Figure, Srcs, namesOf, type Opt } from '../ui/kit';

const EARTH = 24901, MOON = 238855;
const texasArea = () => D.robotaxi.cities.filter((c: Row) => c.state === 'TX').reduce((n: number, c: Row) => n + (coverage()[c.name]?.area_sq_mi || 0), 0);
type Made = { total: string; what: string; shape: 'car' | 'dot'; each: string; parts: [string, number, string][]; by?: number; unit?: (v: number) => string; say: ReactNode; note: ReactNode; src: string[] };
// parts: how many marks of each kind, in order. shape: car, dot. each: what one mark stands for.
const SCALE: Record<string, { name: string; make: () => Made }> = {
  robotaxis: { name: 'Robotaxis', make() {
    const f = D.robotaxi.fleet_history.at(-1), seen = D.robotaxi.metrics.find((m: Row) => m.id === 'active'), per = f.total / texasArea();
    return { total: num(f.total), what: 'robotaxis registered in Texas', shape: 'car', each: 'Each car is one robotaxi.', parts: [['Cybercab', f.cybercab, 'cab'], ['Model Y', f.model_y, 'ink'], ['Not known', f.unlabeled, 'mute']], say: `All out at once, that is about ${per < 1.5 ? 'one car' : `${Math.round(per)} cars`} for every square mile of Tesla’s Texas areas.`, note: `Registered is not the same as in use. ${seen ? `Trackers have seen ${seen.display} on the road.` : ''}`, src: [f.src, seen?.src] };
  } },
  satellites: { name: 'Satellites', make() {
    const s = D.scale.satellites, p = s.starlink / s.active;
    return { total: num(s.starlink), what: 'working Starlink satellites', shape: 'dot', each: 'Each dot is one working satellite.', parts: [['Starlink', s.starlink, 'blue'], ['Everyone else', s.active - s.starlink, 'mute']], say: `${Math.abs(p - 2 / 3) < .035 ? 'About two of every three' : `${Math.round(p * 100)}% of all`} working satellites in orbit are Starlinks.`, note: `Counted ${day(s.as_of)}.`, src: [s.src] };
  } },
  launches: { name: 'Launches', make() {
    const l = D.scale.launches, year = l.as_of.slice(0, 4), days = Math.round((+localDay(l.as_of) - +localDay(`${year}-01-01`)) / 864e5) + 1, gap = days / l.spacex;
    return { total: num(l.spacex), what: `SpaceX launches in ${year}`, shape: 'dot', each: 'Each dot is one launch to orbit, by anyone.', parts: [['SpaceX', l.spacex, 'blue'], ['China', l.china, 'ink'], ['Everyone else', l.world - l.spacex - l.china, 'mute']], say: `One every ${gap.toFixed(1)} days, and ${Math.round(l.spacex / l.world * 100)}% of all launches on Earth.`, note: `${num(l.world)} launches worldwide to ${day(l.as_of)}.`, src: [l.src] };
  } },
  miles: { name: 'Miles', make() {
    const m = milesNow(), laps = Math.floor(m / EARTH);
    return { total: num(laps), what: 'laps around the Earth, driven by robotaxis', shape: 'dot', each: 'Each dot is one lap, 24,901 miles.', parts: [['Laps', laps, 'cab']], say: `The same distance is about ${num(Math.round(m / MOON / 2))} trips to the Moon and back.`, note: `From Tesla’s estimate of ${num(Math.round(m / 1e4) / 100)} million autonomous miles.`, src: ['tesla-robotaxi'] };
  } },
  cars: { name: 'Cars', make() {
    const q = D.tesla.quarters.findLast((r: Row) => r.models), gap = quarterDays(q.q) * 86400 / q.deliveries, of = (k: string) => Math.round(q.models[k] / 100);
    return { total: num(q.deliveries), what: `Teslas delivered, ${qName(q.q)}`, shape: 'dot', each: 'Each dot is 100 cars.', parts: [['Model Y', of('model_y'), 'ink'], ['Model 3', of('model_3'), 'blue'], ['Cybertruck', of('cybertruck'), 'cab'], ['Other', of('other'), 'mute']], by: 100, say: `One handed over every ${Math.round(gap)} seconds, day and night.`, note: 'The split by model is an estimate.', src: [q.src, 'electrek-models', 'cox-q3', 'driveca-models'] };
  } },
  boosters: { name: 'Boosters', make() {
    const b = [...D.falcon_fleet.boosters].sort((x: Row, y: Row) => y.flights - x.flights) as Row[], add = (a: Row[]) => a.reduce((t, x) => t + x.flights, 0), left = 39 - b[0].flights;
    return { total: num(add(b)), what: `flights by the ${b.length} active Falcon boosters`, shape: 'dot', each: 'Each dot is one flight.', parts: [[b[0].id, b[0].flights, 'cab'], ['The next four', add(b.slice(1, 5)), 'blue'], ['The other ' + (b.length - 5), add(b.slice(5)), 'mute']], say: `${b[0].id} has flown ${b[0].flights} times. ${left > 0 ? `${left === 1 ? 'One more flight ties' : `${left} more flights tie`}` : left ? 'That beats' : 'That ties'} the Space Shuttle record of 39.`, note: 'Only boosters still in use.', src: [D.falcon_fleet.src, 'gagadget-39'] };
  } },
  batteries: { name: 'Batteries', make() {
    const q = lastOf(D.tesla.quarters, 'storage_gwh'), homes = q.storage_gwh * 1e6 / (10791 / 365);
    return { total: `${fmt1(q.storage_gwh)} GWh`, what: `of Tesla batteries installed, ${qName(q.q)}`, shape: 'dot', each: 'Each dot is 1,000 homes.', parts: [['Homes', Math.round(homes / 1000), 'good']], by: 1000, say: `Fully charged, they would run about ${num(Math.round(homes / 1e4) * 1e4)} American homes for a day.`, note: 'At 10,791 kWh a year for an average home.', src: [q.src, 'eia-home'] };
  } },
  value: { name: 'Value', make() {
    const t = D.stocks.TSLA, s = D.stocks.SPCX, b = (v: Row) => Math.round(v.market_cap / 1e9), big = s.market_cap > t.market_cap;
    return { total: `$${((t.market_cap + s.market_cap) / 1e12).toFixed(2)}T`, what: 'Tesla and SpaceX together', shape: 'dot', each: 'Each dot is $1 billion.', parts: [['Tesla', b(t), 'ink'], ['SpaceX', b(s), 'blue']], unit: v => `$${(v / 1000).toFixed(2)}T`, say: `${big ? 'SpaceX' : 'Tesla'} is worth ${(Math.max(s.market_cap, t.market_cap) / Math.min(s.market_cap, t.market_cap)).toFixed(1)} times as much as ${big ? 'Tesla' : 'SpaceX'}.`, note: `Market value, ${shortDay(t.market_cap_as_of || t.as_of)}.`, src: [t.market_cap_src, s.market_cap_src] };
  } }
};
export const scaleOpts = Object.entries(SCALE).map(([k, s]) => [k, s.name] as Opt);

// The biggest marks that still fit: columns are filled top to bottom, so each colour takes up its true share of the width.
const fit = (n: number, w: number, h: number, ratio: number) => { let best = [1, 1, 0]; for (let r = 1; r <= Math.min(n, h); r++) { const c = Math.ceil(n / r), s = Math.min(w / c / ratio, h / r); if (s > best[2]) best = [c, r, s]; } return best; };
const rgb = (c: string, ctx: CanvasRenderingContext2D) => { ctx.fillStyle = '#000'; ctx.fillStyle = c; const h = ctx.fillStyle as string; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
type Marks = { n: number; x: Float32Array; y: Float32Array; s: Float32Array; col: Uint8Array; car: boolean; cab: number; colors: number[][] };

// Every mark has a place. When the number changes, the marks on screen fly to their new places, and the ones too many fall away.
export function ScaleTile({ which }: { which: string }) {
  const now = SCALE[which].make(), some = now.parts.filter(p => p[1]), cv = useRef<HTMLCanvasElement>(null), [box, seen] = useSeen<HTMLDivElement>(.3), theme = useTheme(), held = useRef<{ from?: Marks; to?: Marks; t: number; pic?: HTMLCanvasElement }>({ t: 1 });
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext('2d')!; let id = 0, W = 0, H = 0; const h = held.current, dpr = Math.min(3, devicePixelRatio || 1);
    const lay = (): Marks => {
      const n = now.parts.reduce((a, p) => a + p[1], 0), car = now.shape === 'car', [cc, r] = fit(n, W, H, car ? 2.3 : 1), cw = W / cc, ch = Math.min(H / r, car ? cw / 1.9 : cw * 1.6), top = (H - ch * r) / 2, size = Math.min(cw, ch), dot = size * (size < 5 ? .74 : .66);
      const m: Marks = { n, x: new Float32Array(n), y: new Float32Array(n), s: new Float32Array(n), col: new Uint8Array(n), car, cab: -1, colors: now.parts.map(p => rgb(css('--' + p[2], c), ctx)) }; let i = 0;
      now.parts.forEach((p, k) => { if (p[2] === 'cab') m.cab = k; for (const end = i + p[1]; i < end; i++) { m.x[i] = Math.floor(i / r) * cw + cw / 2; m.y[i] = top + (i % r) * ch + ch / 2; m.s[i] = car ? Math.min(cw * .9, ch * 2.6) : dot; m.col[i] = k; } });
      return m;
    };
    const paint = (t: number) => {
      const b = h.to!, a = h.from; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const draw = (m: Marks, i: number, x: number, y: number, s: number, soft: number) => {
        if (soft <= 0 || s <= 0) return; ctx.globalAlpha = soft;
        if (m.car) { const ih = s * .34; if (m.col[i] === m.cab && h.pic) ctx.drawImage(h.pic, x - s / 2, y - ih / 2, s, ih); else { ctx.beginPath(); ctx.roundRect(x - s * .46, y - ih * .4, s * .92, ih * .8, ih * .35); ctx.fill(); } }
        else if (s < 3.4) ctx.fillRect(x - s / 2, y - s / 2, s, s); else { ctx.beginPath(); ctx.arc(x, y, s / 2, 0, 7); ctx.fill(); }
      };
      if (a && t < 1) { ctx.fillStyle = `rgb(${a.colors[0].join(' ')})`; let was = -1; const step = Math.max(1, Math.floor((a.n - b.n) / 2500)); for (let i = b.n; i < a.n; i += step) { if (a.col[i] !== was) { was = a.col[i]; ctx.fillStyle = `rgb(${a.colors[was].join(' ')})`; } draw(a, i, a.x[i], a.y[i] + t * t * H * .5, a.s[i], 1 - t * 1.6); } }
      let fill = ''; const old = a ? a.n : 0, wide = b.n > 4000;
      for (let i = 0; i < b.n; i++) {
        const late = i / b.n * .55, k0 = Math.max(0, Math.min(1, (t - late * .8) / .56)), k = 1 - (1 - k0) ** 3, f = `rgb(${b.colors[b.col[i]].join(' ')})`; if (f !== fill) ctx.fillStyle = fill = f;
        if (t >= 1) draw(b, i, b.x[i], b.y[i], b.s[i], 1);
        else if (a && old) { const j = Math.floor(i / b.n * Math.min(old, b.n)) % old, bend = Math.sin(k * Math.PI) * (wide ? 18 : 46) * ((i % 7) / 3.5 - 1); draw(b, i, a.x[j] + (b.x[i] - a.x[j]) * k, a.y[j] + (b.y[i] - a.y[j]) * k + bend, a.car === b.car ? a.s[j] + (b.s[i] - a.s[j]) * k : b.s[i] * (.2 + .8 * k), Math.min(1, .35 + k)); }
        else { const q = i * 2.39996; draw(b, i, b.x[i] + Math.cos(q) * 260 * (1 - k), b.y[i] + Math.sin(q) * 200 * (1 - k), b.s[i] * k, k); }
      }
      ctx.globalAlpha = 1;
    };
    const size = () => { W = c.clientWidth; H = c.clientHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); };
    size(); if (!W) return; h.from = h.t >= 1 ? h.to : undefined; h.to = lay();
    if (!h.pic) { const img = new Image(); img.onload = () => { const p = document.createElement('canvas'); p.width = 120; p.height = 40; const x = p.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 120, 40); h.pic = p; if (h.t >= 1) paint(1); }; img.src = IMG.cybercab.file; }
    if (still) { h.t = 1; paint(1); } else if (seen) { const t0 = performance.now(), go = (n: number) => { h.t = Math.min(1, Math.max(0, (n - t0) / 1500)); paint(h.t); if (h.t < 1) id = requestAnimationFrame(go); }; h.t = 0; id = requestAnimationFrame(go); }
    const o = new ResizeObserver(() => { if (c.clientWidth === W && c.clientHeight === H) return; cancelAnimationFrame(id); size(); if (!W) return; h.from = undefined; h.to = lay(); if (seen || still) { h.t = 1; paint(1); } }); o.observe(c);
    return () => { cancelAnimationFrame(id); o.disconnect(); if (h.t < 1) h.t = 1; };
  }, [which, seen, theme]);
  return <div className="tile night scale" data-theme="dark" ref={box}><div className="figs"><div className="lead"><b><Figure>{now.total}</Figure></b><span>{now.what}</span></div><p key={which} className="fresh">{now.say}</p></div>
    <canvas ref={cv} role="img" aria-label={`${now.each} ${some.map(p => `${p[0]} ${num(p[1] * (now.by || 1))}`).join(', ')}.`} />
    <div className="legend">{some.length > 1 ? some.map(p => <span key={p[0]}><i style={{ background: tone(p[2]) }} />{p[0]} <b>{now.unit ? now.unit(p[1]) : num(p[1] * (now.by || 1))}</b></span>) : null}<span>{now.each}</span></div>
    <p className="note">{now.note} Source{namesOf(now.src).length > 1 ? 's' : ''}: <Srcs ids={now.src} />.</p></div>;
}
