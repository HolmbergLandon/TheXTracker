'use strict';
// To scale: one mark for every single thing behind a big number, so its size can be seen.
const EARTH = 24901, MOON = 238855;
const texasArea = () => D.robotaxi.cities.filter(c => c.state === 'TX').reduce((n, c) => n + (coverage()[c.name]?.area_sq_mi || 0), 0);
// parts: how many marks of each kind, in order. shape: car, dot. each: what one mark stands for.
const SCALE = {
  robotaxis: { name: 'Robotaxis', make() {
    const f = D.robotaxi.fleet_history.at(-1), seen = D.robotaxi.metrics.find(m => m.id === 'active'), per = f.total / texasArea();
    return { total: num(f.total), what: 'robotaxis registered in Texas', shape: 'car', each: 'Each car is one robotaxi.', parts: [['Cybercab', f.cybercab, 'cab'], ['Model Y', f.model_y, 'ink'], ['Not known', f.unlabeled, 'mute']],
      say: `All out at once, that is about ${per < 1.5 ? 'one car' : `${Math.round(per)} cars`} for every square mile of Tesla’s Texas areas.`, note: `Registered is not the same as in use. ${seen ? `Trackers have seen ${esc(seen.display)} on the road.` : ''}`, src: [f.src, seen?.src] };
  } },
  satellites: { name: 'Satellites', make() {
    const s = D.scale.satellites, p = s.starlink / s.active;
    return { total: num(s.starlink), what: 'working Starlink satellites', shape: 'dot', each: 'Each dot is one working satellite.', parts: [['Starlink', s.starlink, 'blue'], ['Everyone else', s.active - s.starlink, 'mute']],
      say: `${Math.abs(p - 2 / 3) < .035 ? 'About two of every three' : `${Math.round(p * 100)}% of all`} working satellites in orbit are Starlinks.`, note: `Counted ${day(s.as_of)}.`, src: [s.src] };
  } },
  launches: { name: 'Launches', make() {
    const l = D.scale.launches, year = l.as_of.slice(0, 4), days = Math.round((localDay(l.as_of) - localDay(`${year}-01-01`)) / 864e5) + 1, gap = days / l.spacex;
    return { total: num(l.spacex), what: `SpaceX launches in ${year}`, shape: 'dot', each: 'Each dot is one launch to orbit, by anyone.', parts: [['SpaceX', l.spacex, 'blue'], ['China', l.china, 'ink'], ['Everyone else', l.world - l.spacex - l.china, 'mute']],
      say: `One every ${gap.toFixed(1)} days, and ${Math.round(l.spacex / l.world * 100)}% of all launches on Earth.`, note: `${num(l.world)} launches worldwide to ${day(l.as_of)}.`, src: [l.src] };
  } },
  miles: { name: 'Miles', make() {
    const m = milesNow(), laps = Math.floor(m / EARTH);
    return { total: num(laps), what: 'laps around the Earth, driven by robotaxis', shape: 'dot', each: 'Each dot is one lap, 24,901 miles.', parts: [['Laps', laps, 'cab']],
      say: `The same distance is about ${num(Math.round(m / MOON / 2))} trips to the Moon and back.`, note: `From Tesla’s estimate of ${num(Math.round(m / 1e4) / 100)} million autonomous miles.`, src: ['tesla-robotaxi'] };
  } },
  cars: { name: 'Cars', make() {
    const q = D.tesla.quarters.findLast(r => r.models), gap = quarterDays(q.q) * 86400 / q.deliveries, of = k => Math.round(q.models[k] / 100);
    return { total: num(q.deliveries), what: `Teslas delivered, ${qName(q.q)}`, shape: 'dot', each: 'Each dot is 100 cars.', parts: [['Model Y', of('model_y'), 'ink'], ['Model 3', of('model_3'), 'blue'], ['Cybertruck', of('cybertruck'), 'cab'], ['Other', of('other'), 'mute']], by: 100,
      say: `One handed over every ${Math.round(gap)} seconds, day and night.`, note: 'The split by model is an estimate.', src: [q.src, 'electrek-models', 'cox-q3', 'driveca-models'] };
  } },
  boosters: { name: 'Boosters', make() {
    const b = [...D.falcon_fleet.boosters].sort((x, y) => y.flights - x.flights), n = b.reduce((t, x) => t + x.flights, 0), left = 39 - b[0].flights;
    return { total: num(n), what: `flights by the ${b.length} active Falcon boosters`, shape: 'dot', each: 'Each dot is one flight.', parts: [[b[0].id, b[0].flights, 'cab'], ['The next four', b.slice(1, 5).reduce((t, x) => t + x.flights, 0), 'blue'], ['The other ' + (b.length - 5), b.slice(5).reduce((t, x) => t + x.flights, 0), 'mute']],
      say: `${b[0].id} has flown ${b[0].flights} times. ${left > 0 ? `${left === 1 ? 'One more flight ties' : `${left} more flights tie`}` : left ? 'That beats' : 'That ties'} the Space Shuttle record of 39.`, note: 'Only boosters still in use.', src: [D.falcon_fleet.src, 'gagadget-39'] };
  } },
  batteries: { name: 'Batteries', make() {
    const q = lastOf(D.tesla.quarters, 'storage_gwh'), homes = q.storage_gwh * 1e6 / (10791 / 365);
    return { total: `${fmt1(q.storage_gwh)} GWh`, what: `of Tesla batteries installed, ${qName(q.q)}`, shape: 'dot', each: 'Each dot is 1,000 homes.', parts: [['Homes', Math.round(homes / 1000), 'good']], by: 1000,
      say: `Fully charged, they would run about ${num(Math.round(homes / 1e4) * 1e4)} American homes for a day.`, note: 'At 10,791 kWh a year for an average home.', src: [q.src, 'eia-home'] };
  } },
  value: { name: 'Value', make() {
    const t = D.stocks.TSLA, s = D.stocks.SPCX, b = v => Math.round(v.market_cap / 1e9);
    return { total: `$${((t.market_cap + s.market_cap) / 1e12).toFixed(2)}T`, what: 'Tesla and SpaceX together', shape: 'dot', each: 'Each dot is $1 billion.', parts: [['Tesla', b(t), 'ink'], ['SpaceX', b(s), 'blue']], unit: v => `$${(v / 1000).toFixed(2)}T`,
      say: `${s.market_cap > t.market_cap ? 'SpaceX' : 'Tesla'} is worth ${(Math.max(s.market_cap, t.market_cap) / Math.min(s.market_cap, t.market_cap)).toFixed(1)} times as much as ${s.market_cap > t.market_cap ? 'Tesla' : 'SpaceX'}.`, note: `Market value, ${shortDay(t.market_cap_as_of || t.as_of)}.`, src: [t.market_cap_src, s.market_cap_src] };
  } }
};
const scaleTile = () => `<div class="tile night scale" data-theme="dark" id="scale-tile"><div class="figs"></div><canvas role="img"></canvas><div class="legend"></div><p class="note"></p></div>`;

function wireScale() {
  const box = document.getElementById('scale-tile'), cv = box.querySelector('canvas'), ctx = cv.getContext('2d'); let now, shown = 0, anim, seen = still, carPic;
  const total = () => now.parts.reduce((n, p) => n + p[1], 0);
  // The biggest marks that still fit: columns are filled top to bottom, so each colour takes up its true share of the width.
  const fit = (n, w, h, ratio) => { let best = [1, 1, 0]; for (let r = 1; r <= Math.min(n, h); r++) { const c = Math.ceil(n / r), s = Math.min(w / c / ratio, h / r); if (s > best[2]) best = [c, r, s]; } return best; };
  function paint() {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(3, devicePixelRatio || 1), n = total(), isCar = now.shape === 'car'; if (!w || !n) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const [c, r] = fit(n, w, h, isCar ? 2.3 : 1), cw = w / c, ch = Math.min(h / r, isCar ? cw / 1.9 : cw * 1.6), upTo = Math.round(shown * n), top = (h - ch * r) / 2;
    const size = Math.min(cw, ch), dot = size * (size < 5 ? .74 : .66); let i = 0;
    for (const [, count, color] of now.parts) {
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--' + color).trim(); ctx.beginPath();
      for (const end = Math.min(upTo, i + count); i < end; i++) {
        const x = Math.floor(i / r) * cw + cw / 2, y = top + (i % r) * ch + ch / 2;
        if (isCar) { const iw = Math.min(cw * .9, ch * 2.6), ih = iw * .34; if (color === 'cab' && carPic) ctx.drawImage(carPic, x - iw / 2, y - ih / 2, iw, ih); else ctx.roundRect(x - iw * .46, y - ih * .4, iw * .92, ih * .8, ih * .35); }
        else if (size < 5) ctx.rect(x - dot / 2, y - dot / 2, dot, dot); else { ctx.moveTo(x + dot / 2, y); ctx.arc(x, y, dot / 2, 0, 7); }
      }
      ctx.fill(); if (i >= upTo) break;
    }
  }
  const run = () => { cancelAnimationFrame(anim); if (still || !seen) { shown = seen ? 1 : 0; return paint(); } const t0 = performance.now(), go = t => { if (!cv.isConnected) return; const k = Math.min(1, (t - t0) / 1100); shown = 1 - (1 - k) ** 2; paint(); if (k < 1) anim = requestAnimationFrame(go); }; anim = requestAnimationFrame(go); };
  // The Cybercab photo, scaled down once so a few thousand of them stay sharp and quick to draw.
  const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 120; c.height = 40; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 120, 40); carPic = c; paint(); }; img.src = IMG.cybercab.file;
  wireSeg('scale', k => {
    now = SCALE[k].make(); const some = now.parts.filter(p => p[1]);
    box.querySelector('.figs').innerHTML = `<div class="lead"><b>${now.total}</b><span>${now.what}</span></div><p>${now.say}</p>`;
    box.querySelector('.legend').innerHTML = `${some.length > 1 ? some.map(p => `<span><i style="background:${tone(p[2])}"></i>${p[0]} <b>${now.unit ? now.unit(p[1]) : num(p[1] * (now.by || 1))}</b></span>`).join('') : ''}<span>${now.each}</span>`;
    box.querySelector('.note').innerHTML = `${now.note} Source${sourcesOf(now.src).includes(', <a') ? 's' : ''}: ${sourcesOf(now.src)}.`;
    cv.setAttribute('aria-label', `${now.each} ${some.map(p => `${p[0]} ${num(p[1] * (now.by || 1))}`).join(', ')}.`); run();
  });
  const watch = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { seen = true; watch.disconnect(); run(); } }, { threshold: .3 }); if (!still) watch.observe(cv);
  const sized = new ResizeObserver(paint); sized.observe(cv); leaving.push(() => { watch.disconnect(); sized.disconnect(); cancelAnimationFrame(anim); }); onTheme.push(paint);
}
