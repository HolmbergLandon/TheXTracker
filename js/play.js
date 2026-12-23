'use strict';
// Play with the numbers: three small things a visitor can set or watch. Everything is worked out from the same data as the rest of the site.
const quarterDays = q => { const [y, n] = q.split('-Q').map(Number); return Math.round((new Date(y, n * 3, 1) - new Date(y, n * 3 - 3, 1)) / 864e5); };
const opened = Date.now();
// Total miles on a day, read off the line between the two readings around it.
function milesOn(iso) {
  const a = milesRows(), t = r => r.at ?? +localDay(r.date), at = +localDay(iso), i = a.findLastIndex(r => t(r) <= at); if (i < 0) return 0; if (i === a.length - 1) return a[i].m;
  const p = a[i], q = a[i + 1]; return p.m + (q.m - p.m) * (at - t(p)) / (t(q) - t(p));
}
const DEFAULT_YEARLY = 13500;
const playTiles = () => {
  const max = today(), min = milesRows()[0].date;
  return `<div class="grid three play"><article class="tile"><h3>Since you opened this site</h3><ul class="ticks">${[['miles', 'miles driven by robotaxis'], ['cars', 'Teslas delivered'], ['tesla', 'in Tesla revenue'], ['spacex', 'in SpaceX revenue']].map(([k, t]) => `<li><b data-since="${k}">0</b><span>${t}</span></li>`).join('')}</ul><p class="note">At the pace of the last 24 hours for miles, and of ${qName(lastOf(D.tesla.quarters, 'revenue_m').q)} for the rest.</p></article>` +
    `<article class="tile"><h3><label for="play-day">Since a day you pick</label></h3><input id="play-day" type="date" min="${min}" max="${max}"><ul class="ticks" id="play-out" aria-live="polite"></ul><p class="note">Your birthday, a trip, any day since ${day(min)}.</p></article>` +
    `<article class="tile"><h3><label for="play-miles">Your driving against the fleet</label></h3><p class="set"><b id="play-own"></b> miles a year</p><input id="play-miles" type="range" min="1000" max="40000" step="500"><div class="lead"><b id="play-time"></b><span id="play-say"></span></div><p class="note">All robotaxis together, at their pace of the last 24 hours.</p></article></div>`;
};
const spell = s => s < 90 ? `${Math.round(s)} sec` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} hr`;
function wirePlay() {
  const box = main.querySelector('.play'), t = lastOf(D.tesla.quarters, 'revenue_m'), s = lastOf(D.spacex.quarters, 'revenue_m'), sold = lastOf(D.tesla.quarters, 'deliveries');
  const rate = { miles: pace().day / 86400, cars: sold.deliveries / quarterDays(sold.q) / 86400, tesla: t.revenue_m * 1e6 / quarterDays(t.q) / 86400, spacex: s.revenue_m * 1e6 / quarterDays(s.q) / 86400 };
  const go = () => { const sec = (Date.now() - opened) / 1000; box.querySelectorAll('[data-since]').forEach(b => { const k = b.dataset.since, n = Math.floor(rate[k] * sec); b.textContent = (k === 'tesla' || k === 'spacex' ? '$' : '') + num(n); }); };
  const timer = setInterval(go, 100); leaving.push(() => clearInterval(timer)); go();

  const pick = document.getElementById('play-day'), out = document.getElementById('play-out');
  if (!UI.playDay) { const d = new Date(); d.setDate(d.getDate() - 30); UI.playDay = d.toLocaleDateString('sv-SE'); } pick.value = UI.playDay;
  const since = () => {
    const d = pick.value; if (!d || d < pick.min || d > pick.max) { out.innerHTML = `<li><span>Pick a day between ${day(pick.min)} and today.</span></li>`; return; } UI.playDay = d;
    const flew = D.launch_history.rows.filter(r => r[0] >= d).length, f = D.robotaxi.fleet_history, then = f.findLast(r => r.date <= d), grew = then ? f.at(-1).total - then.total : null, area = D.coverage_history.features.filter(x => x.properties.added >= d).length;
    out.innerHTML = [[num(flew), flew === 1 ? 'SpaceX launch' : 'SpaceX launches'], [num(Math.round(milesNow() - milesOn(d))), 'miles driven by robotaxis'], grew != null ? [num(grew), 'more robotaxis registered in Texas'] : [num(f.at(-1).total), 'robotaxis registered in Texas so far'], [num(area), 'robotaxi areas opened or expanded']].map(([n, w]) => `<li><b>${n}</b><span>${w}</span></li>`).join('');
  };
  pick.addEventListener('input', since); since();

  const slide = document.getElementById('play-miles'); slide.value = UI.playMiles || DEFAULT_YEARLY;
  const drive = () => {
    const m = +slide.value, sec = m / rate.miles; UI.playMiles = m; slide.style.setProperty('--at', `${(m - slide.min) / (slide.max - slide.min) * 100}%`);
    document.getElementById('play-own').textContent = num(m); document.getElementById('play-time').textContent = spell(sec);
    document.getElementById('play-say').textContent = `is all the robotaxi fleet needs to drive your year. Every day it does ${num(Math.round(pace().day / m))} of them.`;
  };
  slide.addEventListener('input', drive); drive();
}
