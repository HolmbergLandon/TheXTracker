'use strict';
// Shared data, text helpers and the parts every page is built from.
// Everything from data/ goes through esc() or safe() before it reaches the page.
const D = {}, IMG = {}, HOME = {};
const main = document.getElementById('main'), tip = document.getElementById('tip');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// What the visitor chose on this page (filters, chart tabs, open lists). app.js keeps one of these per history entry, so Back brings it all back.
let UI = {};
// Work to undo when the page changes, and work to redo when the theme changes.
const leaving = [], onTheme = [];

/* Numbers and dates */
const num = n => n == null ? 'n/a' : n.toLocaleString('en-US');
const usd = m => m == null ? 'n/a' : (m < 0 ? '−' : '') + '$' + (Math.abs(m) / 1000).toFixed(1) + 'B';
const fmtK = v => v == null ? 'n/a' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'K';
const fmt1 = v => v == null ? 'n/a' : v.toFixed(1);
const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const localDay = d => { const [y, m, x] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, x); };
const part = (d, o) => localDay(d).toLocaleDateString('en-US', o);
const day = d => part(d, { month: 'short', day: 'numeric', year: 'numeric' });
const shortDay = d => part(d, { month: 'short', day: 'numeric' });
const monthYear = d => part(d, { month: 'short', year: 'numeric' });
const nearDay = d => d.startsWith(D.meta.updated.slice(0, 4)) ? shortDay(d) : day(d);
const usDay = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Chicago' });
const today = () => new Date().toLocaleDateString('sv-SE');
const qName = q => q.replace(/(\d+)-Q(\d)/, 'Q$2 $1');

/* Sources and photos */
const cite = (id, asOf) => { const s = D.sources[id]; return `<span class="src">${s ? `<a href="${safe(s.url)}">${esc(s.name)}</a>` : 'Source missing'}${asOf ? `, ${nearDay(asOf)}` : ''}</span>`; };
// One source line for a whole tile: every source once per date.
const from = a => { const seen = [...new Map(a.filter(m => D.sources[m.src]).map(m => [m.src + m.as_of, cite(m.src, m.as_of)])).values()]; return `Source${seen.length > 1 ? 's' : ''}: ${seen.join('; ')}.`; };
const sourcesOf = ids => [...new Map(ids.filter(id => D.sources[id]).reverse().map(id => [D.sources[id].name, D.sources[id].url])).entries()].reverse().map(([name, url]) => `<a href="${safe(url)}">${esc(name)}</a>`).join(', ');
const photo = (k, extra = 'loading="lazy"') => IMG[k] ? `<img class="p-${esc(k)}" src="${esc(IMG[k].file)}" width="${+IMG[k].w}" height="${+IMG[k].h}" alt="${esc(IMG[k].alt)}" ${extra}>` : '';
const credit = k => IMG[k] ? `${esc(IMG[k].alt)}. Photo: <a href="${safe(IMG[k].url)}">${esc(IMG[k].credit)}</a>, ${esc(IMG[k].license)}` : '';
const arrow = '<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';

/* Status: a dot and a word, always from this list */
const STATUS = {
  live: ['good', 'Running'], driverless: ['good', 'Driverless'], active: ['good', 'Active'], go: ['good', 'Go'], success: ['good', 'Success'], caught: ['good', 'Caught'], recovered: ['good', 'Recovered'], 'on-time': ['good', 'On time'],
  ramping: ['wait', 'Ramping up'], testing: ['wait', 'Testing'], 'safety-driver': ['wait', 'Safety driver'], delayed: ['wait', 'Delayed'], tbc: ['wait', 'To be confirmed'], splashdown: ['wait', 'Splashed down'], review: ['wait', 'Awaiting approval'], late: ['wait', 'Late'],
  failure: ['bad', 'Failed'], partial: ['bad', 'Partial failure'], lost: ['bad', 'Lost on return'], none: ['bad', 'Destroyed in flight'], missed: ['bad', 'Did not happen'],
  planned: ['soft', 'Planned'], announced: ['soft', 'Announced'], tbd: ['soft', 'No date yet'], idle: ['soft', 'Idle'], expended: ['soft', 'Expended'],
  construction: ['blue', 'Being built'], building: ['blue', 'Building'], stacked: ['blue', 'Stacked']
};
const status = (s, word) => { const [tone, text] = STATUS[s] || ['soft', s]; return `<span class="status ${tone}">${esc(word || text)}</span>`; };

/* Page header: a night scene edge to edge. The photo sits on the right and melts into black on the left and at the bottom,
   so every photo, whatever its colours, belongs to the same page. It is always dark, in both themes. Without a photo it is a plain row. */
function pageTop({ title, text = '', lead, label = '', button = '', pic, art, cap, cells = [], leadRow, chart = '', src }) {
  const say = `<div class="say"><div><h1>${title}</h1>${text ? `<p class="sub">${text}</p>` : ''}</div>${lead || leadRow || button ? `<div class="lead">${lead ? `<b>${lead}</b><span>${label}</span>` : leadRow || ''}${button}</div>` : ''}${chart}</div>`;
  if (!art && !pic) return `<section class="wrap top plain">${say}${cells.length ? stats(cells, src) : ''}</section>`;
  return `<section class="night top" data-theme="dark"><figure class="shot">${art || photo(pic, 'fetchpriority="high"')}</figure><div class="wrap">${say}${cells.length ? stats(cells, src) : ''}<p class="cap">${cap || credit(pic)}</p></div></section>`;
}
const button = (href, text, extra = '') => `<a class="btn" href="${href}" ${extra}>${text}</a>`;

/* Two small charts for a page header: columns over time and bars by name */
const columns = (a, name) => { const m = Math.max(...a.map(r => r.n || 0)); return `<div class="cols" role="img" aria-label="${esc(name)}: ${esc(a.map(r => `${r.label} ${r.text}`).join(', '))}">${a.map(r => `<div><b>${esc(r.text)}</b><i style="height:${(r.n || 0) / m * 84}px"></i><span>${esc(r.label)}</span></div>`).join('')}</div>`; };
const barsOf = (a, color) => { const m = Math.max(...a.map(r => r.n)); return `<div class="match">${a.map(r => `<div class="bar"><span>${esc(r.label)}</span><i><s style="width:${r.n / m * 100}%;background:${tone(color)}"></s></i><b>${num(r.n)}</b></div>`).join('')}</div>`; };

/* Stat row: 3 to 6 cells, with one source line for them all. A cell with a link shows an arrow. */
const stats = (cells, src = '') => {
  const a = cells.filter(Boolean);
  return `<div class="tile stats n${a.length}">${a.map(c => { const tag = c.href ? 'a' : 'div'; return `<${tag} class="stat" ${c.href ? `href="${c.href}"` : ''}><span class="label">${c.label}${c.href ? arrow : ''}</span><b class="${c.long ? 'long' : ''}">${c.value}</b><small>${c.note || ''}</small></${tag}>`; }).join('')}${src ? `<p class="from">${src}</p>` : ''}</div>`;
};
const facts = a => stats(a.map(m => ({ label: esc(m.label), value: esc(m.display), note: esc(m.note) })), from(a));

/* Sections and tiles */
const section = (title, body, { note = '', side = '', id = '' } = {}) => `<section class="wrap block" ${id ? `id="${id}"` : ''}><div class="head"><div><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}</div>${side ? `<div class="side">${side}</div>` : ''}</div>${body}</section>`;
const tile = (body, cls = '') => `<div class="tile ${cls}">${body}</div>`;
const tileHead = (title, side = '') => `<div class="tile-head"><h3>${title}</h3>${side}</div>`;
const more = (href, text) => `<a class="more" href="${href}">${text}${arrow}</a>`;
const foot = html => `<p class="note">${html}</p>`;

/* List row, the only dated pattern on the site.
   r: {iso} or {when:[big, small]}, or neither when the heading above already gives the day; title, line, meta, status, extra, id */
const dateCell = r => r.when ? `<div class="when"><b>${esc(r.when[0])}</b>${r.when[1] ? `<span>${esc(r.when[1])}</span>` : ''}</div>`
  : `<time class="when" datetime="${esc(r.iso)}"><b>${shortDay(r.iso)}</b><span>${r.iso.slice(0, 4) === D.meta.updated.slice(0, 4) || r.iso > D.meta.updated ? part(r.iso, { weekday: 'short' }) : r.iso.slice(0, 4)}</span></time>`;
const row = r => `<li class="row${r.iso || r.when ? '' : ' undated'}" ${r.id ? `data-id="${esc(r.id)}"` : ''}>${r.iso || r.when ? dateCell(r) : ''}<div class="what"><div class="t">${r.title}</div>${r.line ? `<p>${r.line}</p>` : ''}${r.extra || ''}</div><div class="meta">${r.meta || ''}</div><div class="end">${r.status || ''}</div></li>`;
const rows = (a, empty = 'Nothing listed right now.') => a.length ? `<ul class="rows">${a.map(row).join('')}</ul>` : `<p class="empty">${empty}</p>`;
const grouped = (a, name, shape = r => r) => [...new Set(a.map(name))].map(g => `<h3 class="group">${esc(g)}</h3>${rows(a.filter(r => name(r) === g).map(r => shape(r, g)))}`).join('');
// The first few rows of a list, then a button for the rest. `key` remembers the choice, `redraw` draws the list again.
const firstOf = (a, n, key) => UI[key] ? a : a.slice(0, n);
const allButton = (a, n, key) => a.length > n && !UI[key] ? `<button type="button" class="btn alt all" data-all="${key}">Show all ${a.length}</button>` : '';
function wireAll(box, key, n, item, redraw) { const b = box.querySelector(`[data-all="${key}"]`); if (b) b.onclick = () => { UI[key] = true; redraw(); const e = box.querySelectorAll(item)[n]; if (e) { if (!e.matches('a,button')) e.tabIndex = -1; e.focus({ preventScroll: true }); } }; }

/* Table: the first column is the title, `st` marks the status column. On phones each row becomes a title, its status, then label and value pairs. */
function table(heads, body, { st = -1, ids = [], cls = '' } = {}) {
  return `<table class="${cls}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body.map((r, n) => `<tr ${ids[n] ? `data-id="${esc(ids[n])}"` : ''}>${r.map((c, i) => `<td class="${i ? i === st ? 'st' : c ? '' : 'none' : 'name'}" data-l="${esc(heads[i].replace(/<[^>]+>/g, ''))}">${i && i !== st ? `<span>${c}</span>` : c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* Photo card, progress steps and directory tile */
const STEPS = ['planned', 'testing', 'ramping', 'live'];
const steps = (at, total = 4, label = '') => `<div class="steps" role="img" aria-label="${esc(label || `Step ${at + 1} of ${total}`)}">${[...Array(total)].map((_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div>`;
const card = c => `<article class="tile card" ${c.id ? `data-id="${esc(c.id)}"` : ''}>${c.pic ? `<div class="pic">${photo(c.pic)}</div>` : ''}<div class="body"><h3>${c.href ? `<a href="${c.href}">${c.title}</a>` : c.title}</h3><p>${c.line}</p><div class="base">${c.steps || ''}<div class="pair">${c.status || ''}${c.src || ''}</div>${c.pic ? `<p class="src">File photo: ${credit(c.pic)}</p>` : ''}</div></div></article>`;
// Photos show only when every card has one and none of them is already on the page.
function rollouts(list, used = []) {
  const pics = list.every(r => IMG[r.photo] && !used.includes(r.photo));
  return `<div class="cards c${list.length % 3 ? 4 : 3}">${list.map(r => card({ title: esc(r.name), line: esc(r.text), href: r.name === 'Cybercab' ? '#robotaxi' : r.name === 'Optimus' ? '#optimus' : r.name.startsWith('Starship') ? '#starship' : '', pic: pics && r.photo, steps: steps(Math.max(0, STEPS.indexOf(r.status)), 4, `${STATUS[r.status][1]}, step ${Math.max(0, STEPS.indexOf(r.status)) + 1} of 4`), status: status(r.status), src: cite(r.src, r.as_of) })).join('')}</div>`;
}
const door = (d, cls = '') => `<a class="tile door ${cls}" href="${d.href}"><div class="pic${d.stage ? ' stage' : ''}">${photo(d.pic, 'loading="lazy" aria-hidden="true"').replace(/alt="[^"]*"/, 'alt=""')}</div><div class="body"><h3>${d.name}</h3>${arrow}<p>${d.fact}</p></div></a>`;

/* Filter: one segmented control for the whole site. wireSeg() runs fn at once with the current choice. */
const seg = (key, name, opts, on = opts[0][0]) => `<div class="seg" role="group" aria-label="${esc(name)}" data-seg="${esc(key)}"><i class="thumb" aria-hidden="true"></i>${opts.map(([v, t, n]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === on}">${esc(t)}${n != null ? `<span>${n}</span>` : ''}</button>`).join('')}</div>`;
function press(box, v, glide = true) {
  box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const b = box.querySelector('[aria-pressed=true]'), t = box.querySelector('.thumb');
  if (!b) return;
  t.style.transition = glide ? '' : 'none';
  t.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; t.style.width = b.offsetWidth + 'px'; t.style.height = b.offsetHeight + 'px';
}
const segSize = new ResizeObserver(es => es.forEach(e => press(e.target, e.target.querySelector('[aria-pressed=true]')?.dataset.v, false)));
function wireSeg(key, fn) {
  const box = main.querySelector(`[data-seg="${CSS.escape(key)}"]`); if (!box) return;
  const has = v => [...box.querySelectorAll('button')].some(b => b.dataset.v === v);
  const v = has(UI[key]) ? UI[key] : box.querySelector('[aria-pressed=true]').dataset.v;
  press(box, v, false); segSize.observe(box); fn(v);
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; UI[key] = b.dataset.v; press(box, b.dataset.v); fn(b.dataset.v); });
}

// How many slips of the finger lie between two words (a letter missing, added, wrong or swapped). Stops counting past max.
function slips(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}

/* Bring one item into view and mark it */
function land(el, mark = true) {
  if (!el) return false;
  if (mark) { main.querySelectorAll('.hit').forEach(x => x.classList.remove('hit')); el.classList.add('hit'); }
  el.scrollIntoView({ block: el.offsetHeight > innerHeight * .7 ? 'start' : 'center' });
  return true;
}
const byId = id => main.querySelector(`[data-id="${CSS.escape(id)}"]`);

/* News: the headline opens our page for its topic, the source is the small link */
const TOPIC = { tesla: ['Tesla', '#tesla'], spacex: ['SpaceX', '#spacex'], robotaxi: ['Robotaxi', '#robotaxi'], launch: ['Launch', '#launches'], filing: ['Filing', '#filings'], other: ['Other', '#companies'] };
function newsHref(u) {
  const m = u.title.match(/\b(Ship|Booster) (\d+)\b/);
  if (m && vehicle(m[1][0] + m[2])) return `#starship-${(m[1][0] + m[2]).toLowerCase()}`;
  if (/\bStarship\b|\bFlight \d+\b/.test(u.title)) return '#starship';
  if (/\bstock\b|\bshares\b/i.test(u.title)) return '#stocks';
  if (/\bCybercab|\brobotaxi/i.test(u.title)) return '#robotaxi';
  if (/\bOptimus\b/.test(u.title)) return '#optimus';
  if (u.topic === 'other') { const c = D.companies.find(x => newsOf(x.name).includes(u)); if (c) return `#companies-${slug(c.name)}`; }
  return TOPIC[u.topic][1];
}
const newsRow = u => ({ iso: u.date, title: `<a href="${newsHref(u)}">${esc(u.title)}</a>`, line: esc(u.text), meta: `${cite(u.src)}${u.post_url ? `<a class="src" href="${safe(u.post_url)}">Post on X</a>` : ''}` });
// Which news belongs to which company.
const ABOUT = { Tesla: u => ['tesla', 'robotaxi'].includes(u.topic) || /\bTesla\b/.test(u.title), SpaceX: u => ['spacex', 'launch'].includes(u.topic) || /\bSpaceX\b/.test(u.title), Neuralink: u => /neuralink|blindsight/i.test(u.title + u.text), 'The Boring Company': u => /boring company|vegas loop|music city loop/i.test(u.title + u.text), 'xAI and X': u => /\bxAI\b|\bGrok\b/.test(u.title + u.text) };
const newsOf = name => D.updates.filter(ABOUT[name] || (u => (u.title + u.text).includes(name)));

/* Tesla's mile counter, carried forward at the current pace. It stops after 36 hours without a new reading. */
const pace = () => D.robotaxi_miles.pace || D.robotaxi_miles.tesla_pace;
const milesAt = () => { const t = +new Date(D.robotaxi_miles.read_at); return Math.min(t + 36 * 36e5, Math.max(t, Date.now())); };
const milesNow = () => Math.floor(D.robotaxi_miles.miles + (milesAt() - new Date(D.robotaxi_miles.read_at)) / 864e5 * pace().day);
// The Cybercab on a dark floor: the photo, its reflection, and a pool of light behind it.
// The Cybercab as a page header: a 3D render made for this site, with a closer crop for phones.
const carRender = () => `<picture><source media="(max-width:759px)" srcset="img/cybercab-render-s.webp" width="1200" height="788">${photo('cybercab-render', 'fetchpriority="high"')}</picture>`;
const RENDER_NOTE = 'The car is a 3D render made for this site, not a Tesla image.';
const car = () => `<div class="stage">${photo('cybercab', '')}<img class="mirror" src="${esc(IMG.cybercab.file)}" width="${+IMG.cybercab.w}" height="${+IMG.cybercab.h}" alt="" aria-hidden="true"></div>`;

/* Figures count up once, the first time a page is opened */
const counted = new Set();
function countUp(view) {
  if (still || counted.has(view)) return; counted.add(view);
  main.querySelectorAll('.lead>b,.stat>b').forEach(el => {
    if (el.children.length || el.closest('.cols,.match')) return; const text = el.textContent, m = text.match(/^([$~+]?)(\d[\d,]*)(\.\d+)?(?![\d:])/);
    if (!m || el.dataset.live != null) return;
    const goal = +(m[2].replace(/,/g, '') + (m[3] || '')), dec = m[3] ? m[3].length - 1 : 0, rest = text.slice(m[0].length), t0 = performance.now();
    if (goal < 10) return;
    const go = now => { if (!el.isConnected) return; const t = Math.min(1, (now - t0) / 500), k = 1 - (1 - t) ** 3; el.textContent = t < 1 ? m[1] + (goal * k).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + rest : text; if (t < 1) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  });
}
