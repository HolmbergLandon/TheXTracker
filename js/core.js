'use strict';
// Shared data and text helpers. Everything from data/ goes through esc() before it reaches the page.
const D = {}, IMG = {};
const main = document.getElementById('main'), tip = document.getElementById('tip');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const num = n => n == null ? 'n/a' : n.toLocaleString('en-US');
const usd = m => m == null ? 'n/a' : (m < 0 ? '−' : '') + '$' + (Math.abs(m) / 1000).toFixed(1) + 'B';
const localDay = d => { const [y, m, x] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, x); };
const day = d => localDay(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDay = d => localDay(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const cite = (id, asOf) => { const s = D.sources[id]; return `<span class="src">${s ? `<a href="${safe(s.url)}">${esc(s.name)}</a>` : 'Source missing'}${asOf ? `, ${day(asOf)}` : ''}</span>`; };
const qName = q => q.replace(/(\d+)-Q(\d)/, 'Q$2 $1');
const photo = (k, extra = '') => IMG[k] ? `<img src="${esc(IMG[k].file)}" width="${+IMG[k].w}" height="${+IMG[k].h}" alt="${esc(IMG[k].alt)}" ${extra}>` : '';
const credit = k => IMG[k] ? `${esc(IMG[k].alt)}. Photo: <a href="${safe(IMG[k].url)}">${esc(IMG[k].credit)}</a>, ${esc(IMG[k].license)}` : '';

const PILL = { live: ['on', 'Running'], driverless: ['on', 'Driverless'], ramping: ['mid', 'Ramping up'], testing: ['mid', 'Testing'], 'safety-driver': ['mid', 'Safety driver'], planned: ['off', 'Planned'], announced: ['off', 'Announced'], delayed: ['bad', 'Delayed'], go: ['on', 'Go'], tbc: ['mid', 'To be confirmed'], tbd: ['off', 'Date not set'], success: ['on', 'Success'], failure: ['bad', 'Failure'], partial: ['bad', 'Partial failure'], caught: ['on', 'Caught'], splashdown: ['mid', 'Splashed down'], lost: ['bad', 'Lost'], none: ['off', 'Not reached'], active: ['on', 'Active'], idle: ['off', 'Idle'], construction: ['mid', 'Being built'] };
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

const band = (html, cls = '') => `<section class="band ${cls}">${html}</section>`;
const head = (t, extra = '', lead = '') => `<div class="head"><div><h2>${t}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${extra}</div>`;
const hero = (k, title, text, extra = '', cls = 'short') => `<section class="hero ${cls}">${photo(k, 'fetchpriority="high"')}<h1>${title}</h1><p>${text}</p>${extra}<p class="cap">${credit(k)}</p></section>`;
const stats = (a, cls = 'three') => `<div class="stats ${cls}">${a.map(m => `<div><span>${esc(m.label)}</span><b>${esc(m.display)}</b>${m.note ? `<span>${esc(m.note)}</span>` : ''}<small>${cite(m.src, m.as_of)}</small></div>`).join('')}</div>`;
const table = (heads, rows, cls = 'stack', rowAttr = () => '') => `<table class="${cls}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, n) => `<tr ${rowAttr(n)}>${r.map((c, i) => `<td data-l="${heads[i].replace(/<[^>]+>/g, '')}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const seg = (name, opts, on) => `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, t, n]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === on}">${esc(t)}${n != null ? `<i>${n}</i>` : ''}</button>`).join('')}</div>`;
const press = (box, v) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
const feed = a => `<ul class="feed">${a.map(u => `<li><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p><small>${day(u.date)}, </small>${cite(u.src)}${u.post_url ? ` <a class="src" href="${safe(u.post_url)}">See the post</a>` : ''}</li>`).join('')}</ul>`;
// Launches per pad this year, counted from the launch history.
const thisYear = () => D.launch_history.as_of.slice(0, 4);
const padCount = id => D.launch_history.rows.filter(r => r[2] === id && r[0].startsWith(thisYear())).length;
