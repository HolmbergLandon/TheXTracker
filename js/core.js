'use strict';
// Shared data and text helpers. Everything from data/ goes through esc() before it reaches the page.
const D = {}, IMG = {}, HOME = {};
const main = document.getElementById('main'), tip = document.getElementById('tip');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const num = n => n == null ? 'n/a' : n.toLocaleString('en-US');
const usd = m => m == null ? 'n/a' : (m < 0 ? '−' : '') + '$' + (Math.abs(m) / 1000).toFixed(1) + 'B';
const localDay = d => { const [y, m, x] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, x); };
const day = d => localDay(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const nearDay = d => d.startsWith(D.meta.updated.slice(0, 4)) ? shortDay(d) : day(d);
const shortDay = d => localDay(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const cite = (id, asOf) => { const s = D.sources[id]; return `<span class="src">${s ? `<a href="${safe(s.url)}">${esc(s.name)}</a>` : 'Source missing'}${asOf ? `<i>${nearDay(asOf)}</i>` : ''}</span>`; };
const qName = q => q.replace(/(\d+)-Q(\d)/, 'Q$2 $1');
const photo = (k, extra = '') => IMG[k] ? `<img src="${esc(IMG[k].file)}" width="${+IMG[k].w}" height="${+IMG[k].h}" alt="${esc(IMG[k].alt)}" ${extra}>` : '';
const credit = k => IMG[k] ? `${esc(IMG[k].alt)}. Photo: <a href="${safe(IMG[k].url)}">${esc(IMG[k].credit)}</a>, ${esc(IMG[k].license)}` : '';

const PILL = { live: ['on', 'Running'], driverless: ['mid', 'Driverless'], ramping: ['mid', 'Ramping up'], testing: ['mid', 'Testing'], 'safety-driver': ['blue', 'Safety driver'], planned: ['off', 'Planned'], announced: ['off', 'Announced'], delayed: ['bad', 'Delayed'], go: ['on', 'Go'], tbc: ['mid', 'To be confirmed'], tbd: ['off', 'Date not set'], success: ['on', 'Success'], failure: ['bad', 'Failure'], partial: ['bad', 'Partial failure'], caught: ['on', 'Caught'], splashdown: ['mid', 'Splashed down'], lost: ['bad', 'Lost on return'], none: ['off', 'Destroyed in flight'], active: ['mid', 'Active'], idle: ['off', 'Idle'], construction: ['blue', 'Being built'], review: ['blue', 'Awaiting approval'] };
const pill = s => { const [c, t] = PILL[s] || ['off', s]; return `<span class="pill ${c}">${esc(t)}</span>`; };

const when = l => {
  const d = new Date(l.net);
  if (l.precision === 'time') return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  if (l.precision === 'day') return day(l.net);
  if (l.precision === 'month') return d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
};
// A launch known only by month or quarter sorts after the dated ones in that period.
const sortKey = l => { const d = new Date(l.net); return l.precision === 'time' || l.precision === 'day' ? +d : Date.UTC(d.getUTCFullYear(), l.precision === 'month' ? d.getUTCMonth() + 1 : Math.floor(d.getUTCMonth() / 3) * 3 + 3, l.precision === 'month' ? 0 : 1); };
const upcoming = () => D.launches.upcoming.filter(l => l.precision !== 'time' || new Date(l.net) > Date.now() - 36e5).sort((a, b) => sortKey(a) - sortKey(b));
const nextLaunch = () => upcoming().find(l => l.precision === 'time' && new Date(l.net) > Date.now());
const left = l => { const s = Math.max(0, (new Date(l.net) - Date.now()) / 1000 | 0), p = n => String(n).padStart(2, '0'), d = s / 86400 | 0; return `${d ? d + 'd ' : ''}${p(s % 86400 / 3600 | 0)}:${p(s % 3600 / 60 | 0)}:${p(s % 60)}`; };

// Every page is built from the same parts: a photo hero with a strip of figures, then bands with a heading on the left and controls on the right.
const band = (html, cls = '') => `<section class="band ${cls}">${html}</section>`;
const head = (t, extra = '', lead = '') => `<div class="head"><div><h2>${t}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${extra}</div>`;
const strip = a => `<div class="strip">${a.filter(Boolean).map(([label, value, note = '', href]) => `<${href ? `a href="${href}"` : 'div'}><span>${label}</span><b>${value}</b><small>${note}</small></${href ? 'a' : 'div'}>`).join('')}</div>`;
const facts = a => strip(a.map(m => [esc(m.label), esc(m.display), `${m.note ? `<i>${esc(m.note)}</i>` : ''}${cite(m.src, m.as_of)}`]));
const hero = (k, title, text, { extra = '', nums = '', cls = '', cap = credit(k), art = photo(k, 'fetchpriority="high"') } = {}) => `<section class="hero ${cls}">${art}<div class="say"><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}${extra}</div>${nums}<p class="cap">${cap}</p></section>`;
const car = () => `<div class="car">${photo('cybercab')}${photo('cybercab', 'aria-hidden="true"').replace(/alt="[^"]*"/, 'alt=""')}</div>`;
// Dated lists: a heading for each month or year, then a small calendar block, so the date never runs into the text.
const part = (d, o) => localDay(d).toLocaleDateString('en-US', o);
const dateBlock = (iso, by, open) => open ? '<time class="open"><b>TBD</b><span>day</span></time>' : `<time datetime="${esc(iso)}"><b>${part(iso, { day: 'numeric' })}</b><span>${by === 'month' ? part(iso, { weekday: 'short' }) : part(iso, { month: 'short' })}</span></time>`;
const dated = (a, by, line, cls = '') => { const group = r => by === 'month' ? part(r.iso, { month: 'long', year: 'numeric' }) : r.iso.slice(0, 4), names = [...new Set(a.map(group))]; return names.map(g => `<section class="when-group"><h3>${g}</h3><ul class="rows ${cls}">${a.filter(r => group(r) === g).map(r => `<li>${dateBlock(r.iso, by, r.open)}${line(r)}</li>`).join('')}</ul></section>`).join(''); };
const rows = a => dated(a, 'year', r => `<div><h4>${r.title}</h4>${r.text ? `<p>${r.text}</p>` : ''}</div><div class="end">${r.end || ''}</div>`);
// Sources shared by a whole list go under it once, instead of on every line.
const sourcesOf = a => { const ids = [...new Set(a.map(x => x.src))].filter(id => D.sources[id]); return ids.map(id => `<a href="${safe(D.sources[id].url)}">${esc(D.sources[id].name)}</a>`).join(', '); };
const TOPIC = { tesla: 'Tesla', spacex: 'SpaceX', robotaxi: 'Robotaxi', launch: 'Launch', filing: 'Filing', other: 'Other' };
const rowDay = d => d.startsWith(D.meta.updated.slice(0, 4)) ? shortDay(d) : `${shortDay(d)} <small>${d.slice(0, 4)}</small>`;
const headline = u => D.sources[u.src] ? `<a href="${safe(D.sources[u.src].url)}">${esc(u.title)}</a>` : esc(u.title);
const usDay = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Chicago' });
const news = a => rows(a.map(u => ({ iso: u.date, title: headline(u), text: esc(u.text), end: `${u.topic ? `<span class="tag">${TOPIC[u.topic]}</span>` : ''}${cite(u.src)}${u.post_url ? ` <a class="src" href="${safe(u.post_url)}">Post</a>` : ''}` })));
// Tesla's counter, carried forward at the current pace. It stops after 36 hours without a new reading.
const pace = () => D.robotaxi_miles.pace || D.robotaxi_miles.tesla_pace;
const milesNow = () => Math.floor(D.robotaxi_miles.miles + Math.min(36 * 36e5, Math.max(0, Date.now() - new Date(D.robotaxi_miles.read_at))) / 864e5 * pace().day);
const table = (heads, rows, cls = 'stack', rowAttr = () => '') => `<table class="${cls}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, n) => `<tr ${rowAttr(n)}>${r.map((c, i) => `<td data-l="${heads[i].replace(/<[^>]+>/g, '')}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const seg = (name, opts, on) => `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, t, n]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === on}">${esc(t)}${n != null ? `<i>${n}</i>` : ''}</button>`).join('')}</div>`;
const press = (box, v) => box.querySelectorAll('button').forEach(b => { const on = b.dataset.v === v, p = b.parentNode; b.setAttribute('aria-pressed', on); if (on) p.scrollLeft = b.offsetLeft - p.offsetLeft - (p.clientWidth - b.offsetWidth) / 2; });
const fade = () => document.querySelectorAll('.seg').forEach(s => s.classList.toggle('more', s.scrollWidth - s.scrollLeft > s.clientWidth + 4));
// Launches per pad this year, counted from the launch history.
const thisYear = () => String(D.launches.counts.year);
const padCount = id => D.launch_history.rows.filter(r => r[2] === id && r[0].startsWith(thisYear())).length;
