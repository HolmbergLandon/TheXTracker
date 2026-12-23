'use strict';
// Charts. chart(id, views) registers one or more views; more than one adds buttons to switch between them.
// view: {tab, title, sub, kind:'bars'|'area'|'lines', series:[{key,name,color}], rows:[{label, ...}], fmt, src, ranges:[[name, days]], vs}
// group: true on a bars view puts the series side by side instead of stacking them, for numbers that must not be added up.
// The big number and the legend always show the point under the pointer, or the newest point.
const charts = {}, COL = { white: '#ededee', gold: '#e3bd72', slate: '#6d829c', dim: '#62626a' };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

function chart(id, views) {
  charts[id] = { views, tab: 0, range: 0, hot: null, t: still ? 1 : 0 };
  const v = views[0];
  return `<figure class="panel" data-fig="${id}"><div class="fh"><div><h3 data-t></h3><div class="big" data-big></div><p class="when" data-when></p></div><div class="ctl">${views.length > 1 ? seg('Measure', views.map((x, i) => [String(i), x.tab]), '0') : ''}${v.ranges ? seg('Range', v.ranges.map((x, i) => [String(i), x[0]]), '0').replace('class="seg"', 'class="seg" data-range') : ''}</div></div><div class="leg" data-leg></div><svg data-chart="${id}" role="img" tabindex="0"></svg><details><summary>Table and sources</summary><p class="src" data-sub></p><div class="scroll" data-tab></div><span class="src" data-src></span></details></figure>`;
}
const rowsOf = c => { const v = c.views[c.tab], d = v.ranges?.[c.range]?.[1]; if (!d) return v.rows; const end = +localDay(v.rows.at(-1).date); return v.rows.filter(r => end - localDay(r.date) <= d * 864e5); };
const totalOf = (v, r) => v.kind === 'lines' ? r[v.series.at(-1).key] : v.series.every(s => r[s.key] == null) ? null : v.series.reduce((a, s) => a + (r[s.key] || 0), 0);
function fillChart(fig) {
  const c = charts[fig.dataset.fig], v = c.views[c.tab], rows = rowsOf(c), q = s => fig.querySelector(s);
  q('[data-t]').textContent = v.title; q('[data-sub]').textContent = v.sub || '';
  q('[data-tab]').innerHTML = table(['Period', ...v.series.map(s => esc(s.name))], (v.tableRows || rows).map(r => [esc(r.label), ...v.series.map(s => v.fmt(r[s.key]))]), '');
  q('[data-src]').innerHTML = [...new Set([].concat(v.src || rows.map(r => r.src)).filter(Boolean))].map(s => cite(s)).join(', ');
  q('svg').setAttribute('aria-label', `${v.title}. Use the arrow keys to read each point, or open the table.`);
  c.hot = null; c.t = still ? 1 : 0; c.seen = false; seenOnce.unobserve(q('svg')); seenOnce.observe(q('svg')); readout(fig); draw(q('svg'));
}
function readout(fig) {
  const c = charts[fig.dataset.fig], v = c.views[c.tab], rows = rowsOf(c); let i = c.hot;
  if (i == null) { i = rows.length - 1; while (i > 0 && totalOf(v, rows[i]) == null) i--; }
  const r = rows[i], n = totalOf(v, r), p = i && v.kind === 'bars' ? totalOf(v, rows[i - 1]) : null, ch = p > 0 && n != null ? (n - p) / p * 100 : null;
  fig.querySelector('[data-big]').textContent = v.group ? r.label : v.fmt(n);
  fig.querySelector('[data-when]').innerHTML = v.group ? '' : `${esc(r.label)}${ch != null && !v.flat ? ` <span class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '+' : '−'}${Math.abs(ch).toFixed(0)}%</span> on the period before` : ''}`;
  fig.querySelector('[data-leg]').innerHTML = v.series.length > 1 ? v.series.map(s => `<span><i style="background:${COL[s.color]}"></i>${esc(s.name)} <b>${v.fmt(r[s.key])}</b></span>`).join('') : '';
}
function draw(svg) {
  const c = charts[svg.dataset.chart]; if (!c) return;
  const id = svg.dataset.chart, v = c.views[c.tab], rows = rowsOf(c), W = svg.clientWidth, H = svg.clientHeight || 280, T = 26, B = 32, n = rows.length; if (!W || !n) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const t = (x, y, s, cls = '', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${esc(s)}</text>`, k = 1 - (1 - c.t) ** 3;
  const bars = v.kind === 'bars', tot = r => v.kind === 'lines' || v.group ? Math.max(...v.series.map(s => r[s.key] || 0)) : v.series.reduce((a, s) => a + (r[s.key] || 0), 0);
  const vals = rows.map(tot), low = v.group ? rows.flatMap(r => v.series.map(s => r[s.key] || 0)) : vals, max = Math.max(0, ...vals), min = Math.min(0, ...low), y = a => T + (max - a) / (max - min || 1) * (H - T - B - (min < 0 ? 22 : 0));
  let o = `<defs>${v.series.map((s, i) => `<linearGradient id="${id}g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL[s.color]}" stop-opacity=".42"/><stop offset="1" stop-color="${COL[s.color]}" stop-opacity="0"/></linearGradient>`).join('')}${v.series.map((s, i) => `<linearGradient id="${id}b${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL[s.color]}"/><stop offset="1" stop-color="${COL[s.color]}" stop-opacity=".6"/></linearGradient>`).join('')}<linearGradient id="${id}lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d79c"/><stop offset="1" stop-color="#b98f42"/></linearGradient><clipPath id="${id}c"><rect x="-10" y="-20" width="${(W + 20) * k}" height="${H + 40}"/></clipPath></defs>`;
  if (bars) {
    let li = n - 1; while (li > 0 && totalOf(v, rows[li]) == null) li--;
    const step = W / n, w = Math.min(46, step * .46), lit = c.hot ?? li, one = v.series.length === 1;
    if (v.group) {
      const m = v.series.length, gap = 3, bw = Math.min(40, (step * .72 - gap * (m - 1)) / m), name = r => step < 70 ? r.label.replace(/ 20/, ' ’') : r.label;
      o += `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#fff" opacity=".16"/>`;
      rows.forEach((r, i) => {
        const cx = step * (i + .5), on = i === lit, left = cx - (bw * m + gap * (m - 1)) / 2;
        if (c.hot === i) o += `<rect x="${left - 8}" y="4" width="${bw * m + gap * (m - 1) + 16}" height="${H - 6}" rx="8" fill="#fff" opacity=".05"/>`;
        v.series.forEach((s, j) => {
          const x = left + j * (bw + gap), a = r[s.key]; if (a == null) { o += t(x + bw / 2, y(0) - 10, 'n/a'); return; }
          const h = Math.max(2, Math.abs(y(a * k) - y(0)));
          o += `<rect x="${x}" y="${a < 0 ? y(0) : y(0) - h}" width="${bw}" height="${h}" rx="${Math.min(5, h / 2)}" fill="url(#${id}b${j})" opacity="${on ? 1 : .55}"/>`;
          if (bw >= 34) o += t(x + bw / 2, a < 0 ? y(0) + h + 18 : y(0) - h - 10, v.fmt(a), on ? 'v' : '');
        });
        o += t(cx, H - 6, name(r), on ? 'v' : '');
      });
    } else rows.forEach((r, i) => {
      const cx = step * (i + .5), x = cx - w / 2, on = i === lit, none = v.series.every(s => r[s.key] == null); let acc = 0;
      if (c.hot === i) o += `<rect x="${x - 8}" y="4" width="${w + 16}" height="${H - 6}" rx="8" fill="#fff" opacity=".05"/>`;
      v.series.forEach((s, j) => {
        const q = (r[s.key] || 0) * k; if (!q) return;
        const a = y(Math.max(acc, acc + q)), h = Math.max(2, Math.abs(y(acc + q) - y(acc)) - (j ? 3 : 0)); acc += q;
        o += `<rect x="${x}" y="${a}" width="${w}" height="${h}" rx="${Math.min(5, h / 2)}" fill="${q < 0 ? '#e0705c' : one && on ? `url(#${id}lit)` : `url(#${id}b${j})`}" opacity="${on ? 1 : one ? .5 : .62}"/>`;
      });
      o += t(cx, none ? y(0) - 10 : vals[i] < 0 ? y(vals[i]) + 18 : y(vals[i] * k) - 10, none ? 'n/a' : v.fmt(vals[i]), on ? 'v' : '') + t(cx, H - 6, step < 70 ? r.label.replace(/ 20/, ' ’') : r.label, on ? 'v' : '');
    });
    c.at = px => Math.max(0, Math.min(n - 1, px / step | 0));
  } else {
    const t0 = +localDay(rows[0].date), t1 = +localDay(rows[n - 1].date), x = r => (localDay(r.date) - t0) / (t1 - t0 || 1) * (W - 8) + 1, g = niceStep(max);
    let grid = ''; for (let j = 1; g * j < max; j++) { o += `<line x1="0" x2="${W}" y1="${y(g * j)}" y2="${y(g * j)}" stroke="#fff" opacity=".07"/>`; grid += t(0, y(g * j) - 7, v.fmt(g * j), '', 'start'); }
    o += `<g clip-path="url(#${id}c)">`; const base = rows.map(() => 0), ends = [];
    v.series.forEach((s, i) => {
      const p = rows.map((r, j) => [r, j]).filter(([r]) => r[s.key] != null), low = base.slice(); if (!p.length) return;
      if (v.kind === 'area') p.forEach(([r, j]) => { base[j] += r[s.key]; });
      const at = ([r, j]) => `${x(r).toFixed(1)},${y(v.kind === 'area' ? base[j] : r[s.key]).toFixed(1)}`, line = p.map(at), under = p.map(([r, j]) => `${x(r).toFixed(1)},${y(v.kind === 'area' ? low[j] : 0).toFixed(1)}`).reverse();
      if (v.kind === 'area' || i === v.series.length - 1) o += `<polygon points="${line.concat(under).join(' ')}" fill="url(#${id}g${i})"/>`;
      o += `<polyline points="${line.join(' ')}" fill="none" stroke="${COL[s.color]}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>`; ends.push([at(p.at(-1)).split(','), COL[s.color], v.kind === 'area' && v.series.length > 1 && `${s.name} ${v.fmt(p.at(-1)[0][s.key])}`, y(low[p.at(-1)[1]])]);
    });
    o += '</g>' + grid + (c.t === 1 && c.hot == null ? ends.map(([[a, b], f, name, under]) => `${name && under - b > 26 ? t(W - 14, (+b + under) / 2 + 8, name, 'v', 'end') : ''}<circle cx="${a}" cy="${b}" r="9" fill="${f}" opacity=".2"/><circle cx="${a}" cy="${b}" r="4" fill="${f}"/>`).join('') : '');
    const ticks = W < 520 ? 3 : 5; for (let j = 0; j < ticks; j++) { const r = rows[Math.round(j * (n - 1) / (ticks - 1))]; if (r) o += t(j === 0 ? 0 : j === ticks - 1 ? W : x(r), H - 6, shortDay(r.date), '', j === 0 ? 'start' : j === ticks - 1 ? 'end' : 'middle'); }
    if (c.hot != null) { const r = rows[c.hot]; let acc = 0; o += `<line x1="${x(r)}" x2="${x(r)}" y1="4" y2="${y(0)}" stroke="#fff" opacity=".45"/>`; v.series.forEach(s => { if (r[s.key] == null) return; acc = v.kind === 'area' ? acc + r[s.key] : r[s.key]; o += `<circle cx="${x(r)}" cy="${y(acc)}" r="5" fill="${COL[s.color]}" stroke="#000" stroke-width="2"/>`; }); }
    c.at = px => { let b = 0; rows.forEach((r, i) => { if (Math.abs(x(r) - px) < Math.abs(x(rows[b]) - px)) b = i; }); return b; };
  }
  svg.innerHTML = o + `<rect width="${W}" height="${H}" fill="transparent"/>`;
}
const niceStep = m => { const s = (m || 1) / 4, p = 10 ** Math.floor(Math.log10(s)); return [1, 2, 5, 10].map(k => k * p).find(k => k >= s); };
// Each chart draws itself in the first time it is seen.
const seenOnce = new IntersectionObserver(es => es.forEach(e => {
  const c = charts[e.target.dataset.chart]; if (!e.isIntersecting || !c || c.seen) return; c.seen = true; seenOnce.unobserve(e.target); if (still) return;
  const t0 = performance.now(), go = now => { if (!e.target.isConnected) return; c.t = Math.min(1, Math.max(0, (now - t0) / 900)); draw(e.target); if (c.t < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
}), { threshold: .25 });

const showTip = (e, text) => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.max(6, Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + 'px'; };
let hotSvg = null;
const point = (svg, i) => { const c = charts[svg.dataset.chart]; if (!c || c.hot === i) return; c.hot = i; draw(svg); readout(svg.closest('figure')); };
const hideTip = () => { tip.hidden = true; if (hotSvg) point(hotSvg, null); hotSvg = null; };
const touch = e => {
  const svg = e.target.closest?.('svg[data-chart]'), el = e.target.closest?.('[data-tip]');
  if (el) { hideTip(); return showTip(e, el.dataset.tip); }
  if (svg !== hotSvg) hideTip(); if (!svg) return;
  const i = charts[svg.dataset.chart].at?.(e.clientX - svg.getBoundingClientRect().left); if (i != null) { hotSvg = svg; point(svg, i); }
};
document.addEventListener('pointermove', touch); document.addEventListener('pointerdown', touch);
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-tip]'), r = el?.getBoundingClientRect(); if (el && el.matches(':focus-visible')) showTip({ clientX: r.left, clientY: r.top }, el.dataset.tip); });
document.addEventListener('keydown', e => { const svg = e.target.closest?.('svg[data-chart]'), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!svg || !d) return; e.preventDefault(); const c = charts[svg.dataset.chart], n = rowsOf(c).length; hotSvg = svg; point(svg, Math.max(0, Math.min(n - 1, (c.hot ?? (d > 0 ? -1 : n)) + d))); });
addEventListener('scroll', () => { const a = document.activeElement; if (a?.matches('[data-tip]:focus-visible') && !tip.hidden) { const r = a.getBoundingClientRect(); showTip({ clientX: r.left, clientY: r.top }, a.dataset.tip); } else tip.hidden = true; }, { passive: true });
document.addEventListener('focusout', e => { if (e.target.closest?.('[data-tip],svg[data-chart]')) hideTip(); });

const quarterView = (tab, title, key, q, fmt, sub) => ({ tab, title, sub, kind: 'bars', fmt, series: [{ key, name: tab, color: 'white' }], rows: q.map(r => ({ ...r, label: qName(r.q) })) });

// A year of launches, one square a day.
function calendar(year) {
  const by = {}; D.launch_history.rows.forEach(([d, v, , , m]) => { if (d.startsWith(year)) (by[d] ??= []).push(`${m} (${v})`); });
  const s = 13, off = new Date(+year, 0, 1).getDay(); let o = '', m = -1;
  for (let i = 0; ; i++) {
    const d = new Date(+year, 0, 1 + i); if (d.getFullYear() !== +year) break;
    const k = `${year}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, col = (i + off) / 7 | 0, a = by[k] || [];
    if (d.getMonth() !== m) { m = d.getMonth(); o += `<text x="${col * (s + 2)}" y="9">${d.toLocaleDateString('en-US', { month: 'short' })}</text>`; }
    o += `<circle cx="${col * (s + 2) + s / 2}" cy="${24 + d.getDay() * (s + 2)}" r="${a.length ? 5.6 : 2}" fill="${['#3a3a40', '#9b7b41', '#e3bd72', '#fff3d9'][Math.min(3, a.length)]}" ${a.length ? `data-tip="${esc([day(k), ...a].join('\n'))}"` : ''}/>`;
  }
  const n = Object.values(by).flat().length;
  return `<div class="scroll"><div class="cal"><svg viewBox="0 0 ${54 * (s + 2)} ${18 + 7 * (s + 2)}" role="img" aria-label="${n} launches in ${year}, shown by day">${o}</svg></div></div><div class="leg"><span>${n} launches on ${Object.keys(by).length} days</span><span><i style="background:#9b7b41"></i>1</span><span><i style="background:#e3bd72"></i>2</span><span><i style="background:#fff3d9"></i>3 or more</span></div>`;
}
