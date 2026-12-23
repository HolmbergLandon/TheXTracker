'use strict';
// Charts. chart(id, views, ctl) registers one or more views; more than one adds a control to switch between them.
// view: {tab, title, note, kind:'bars'|'area'|'lines', series:[{key,name,color}], rows:[{label, src, ...}], fmt, src, ranges:[[name, days]], flat, group}
// group: true on a bars view puts the series side by side instead of stacking them, for numbers that must not be added up.
// flat: true leaves out the change on the period before.
// Colours are CSS custom properties, so a theme switch needs no redraw. The big number always shows the point under the pointer, or the newest one.
const charts = {};
const tone = c => `var(--${c})`;

function chart(id, views) {
  const keep = UI['chart.' + id] || '0', keepR = UI['range.' + id] || '0', v = views[0];
  charts[id] = { views, tab: 0, range: 0, hot: null, t: still ? 1 : 0 };
  return `<figure class="tile chart" data-fig="${id}"><div class="tile-head"><h3 data-title>${esc(v.title)}</h3>${views.length > 1 || v.ranges ? `<div class="ctl">${views.length > 1 ? seg('chart.' + id, 'Measure', views.map((x, i) => [String(i), x.tab]), keep) : ''}${v.ranges ? seg('range.' + id, 'Range', v.ranges.map((x, i) => [String(i), x[0]]), keepR) : ''}</div>` : ''}</div>` +
    `<div class="read"><b data-big></b><p data-period></p></div><div class="legend" data-legend></div><svg data-chart="${id}" role="img" tabindex="0"></svg><p class="note" data-note></p><details><summary>Show the table</summary><div class="scroll" data-table></div></details></figure>`;
}
function wireCharts() {
  main.querySelectorAll('[data-fig]').forEach(fig => {
    const id = fig.dataset.fig, c = charts[id]; let ready = false;
    wireSeg('chart.' + id, v => { c.tab = +v; const r = fig.querySelector(`[data-seg="range.${id}"]`); if (r) r.hidden = !c.views[c.tab].ranges; if (ready) fillChart(fig); });
    wireSeg('range.' + id, v => { c.range = +v; if (ready) fillChart(fig); });
    ready = true; fillChart(fig); chartSize.observe(fig.querySelector('svg'));
  });
}
const rowsOf = c => { const v = c.views[c.tab], d = v.ranges?.[c.range]?.[1]; if (!d) return v.rows; const end = +localDay(v.rows.at(-1).date); return v.rows.filter(r => end - localDay(r.date) <= d * 864e5); };
const totalOf = (v, r) => v.kind === 'lines' ? r[v.series.at(-1).key] : v.series.every(s => r[s.key] == null) ? null : v.series.reduce((a, s) => a + (r[s.key] || 0), 0);
const lastRow = (v, a) => { let i = a.length - 1; while (i > 0 && (v.group ? v.series.some(s => a[i][s.key] == null) : totalOf(v, a[i]) == null)) i--; return i; };

function fillChart(fig) {
  const c = charts[fig.dataset.fig], v = c.views[c.tab], a = rowsOf(c), q = s => fig.querySelector(s), svg = q('svg');
  const ids = [].concat(v.src || a.map(r => r.src)).filter(Boolean), period = r => r.src && v.kind === 'bars' && D.sources[r.src] ? `<a href="${safe(D.sources[r.src].url)}">${esc(r.label)}</a>` : esc(r.label);
  q('[data-title]').textContent = v.title;
  q('[data-note]').innerHTML = `${v.note ? esc(v.note) + ' ' : ''}Source: ${sourcesOf(ids)}.`;
  q('[data-table]').innerHTML = `<table class="data"><thead><tr><th scope="col">Period</th>${v.series.map(s => `<th scope="col">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${(v.tableRows || a).map(r => `<tr><td>${period(r)}</td>${v.series.map(s => `<td>${v.fmt(r[s.key])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  svg.setAttribute('aria-label', `${v.title}. Use the arrow keys to read each point, or open the table.`);
  c.hot = null; c.t = still ? 1 : 0; c.seen = false; seenOnce.unobserve(svg); seenOnce.observe(svg); readout(fig); draw(svg);
}
function readout(fig) {
  const c = charts[fig.dataset.fig], v = c.views[c.tab], a = rowsOf(c), i = c.hot ?? lastRow(v, a), r = a[i], n = totalOf(v, r);
  const p = i && v.kind === 'bars' && !v.flat && !v.group ? totalOf(v, a[i - 1]) : null, src = r.src && D.sources[r.src], name = src && v.kind === 'bars' ? `<a href="${safe(src.url)}">${esc(r.label)}</a>` : esc(r.label);
  let change = '';
  if (p != null && n != null) change = p > 0 && n > 0 ? `, ${n >= p ? 'up' : 'down'} ${Math.abs((n - p) / p * 100).toFixed(0)}% on ${esc(a[i - 1].label)}` : `, from ${v.fmt(p)} in ${esc(a[i - 1].label)}`;
  fig.querySelector('[data-big]').textContent = v.group ? r.label : v.fmt(n);
  fig.querySelector('[data-period]').innerHTML = v.group ? '' : name + change;
  fig.querySelector('[data-legend]').innerHTML = v.series.length > 1 ? v.series.map(s => `<span><i style="background:${tone(s.color)}"></i>${esc(s.name)} <b>${v.fmt(r[s.key])}</b></span>`).join('') : '';
}

const niceStep = m => { const s = (m || 1) / 3.6, p = 10 ** Math.floor(Math.log10(s)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= s); };
const shortLabel = (s, tight) => tight ? s.replace(/ 20(\d\d)$/, ' ’$1') : s;
// A bar with rounded corners only at the end away from the zero line.
const bar = (x, y, w, h, r, up) => { r = Math.min(r, h, w / 2); return up ? `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z` : `M${x} ${y}V${y + h - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}V${y}z`; };
function draw(svg) {
  const c = charts[svg.dataset.chart]; if (!c) return;
  const v = c.views[c.tab], a = rowsOf(c), W = svg.clientWidth, H = svg.clientHeight, n = a.length; if (!W || !H || !n) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const T = 28, B = 30, k = 1 - (1 - c.t) ** 3, bars = v.kind === 'bars';
  const text = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
  const rule = (y, x = 0, cls = 'grid') => `<line class="${cls}" x1="${x}" x2="${W}" y1="${y}" y2="${y}"/>`;
  const tops = a.map(r => v.kind === 'lines' || v.group ? Math.max(...v.series.map(s => r[s.key] || 0)) : v.series.reduce((t, s) => t + Math.max(0, r[s.key] || 0), 0)), lows = a.flatMap(r => v.series.map(s => r[s.key] || 0));
  const max = Math.max(0, ...tops), min = bars ? Math.min(0, ...lows) : 0, y = q => T + (max - q) / (max - min || 1) * (H - T - B - (min < 0 ? 20 : 0)), g = niceStep(max - min);
  const lines = []; for (let q = Math.ceil(min / g) * g; q <= max + g * .02 && lines.length < 5; q += g) if (Math.abs(q) > g / 9) lines.push(q);
  let o = '';
  if (bars) {
    const m = v.series.length, lit = c.hot ?? lastRow(v, a), sample = Math.max(...a.map(r => Math.max(...(v.group ? v.series.map(s => v.fmt(r[s.key]).length) : [v.fmt(totalOf(v, r)).length])))) * 7.6;
    const wide = W / n, bw0 = v.group ? Math.min(44, (wide * .74 - 3 * (m - 1)) / m) : Math.min(56, wide * .56), direct = v.group ? bw0 >= sample * .86 : wide >= sample + 2;
    const L = direct ? 0 : 46, step = (W - L) / n, bw = v.group ? Math.min(44, (step * .74 - 3 * (m - 1)) / m) : Math.min(56, step * .56);
    lines.forEach(q => { o += rule(y(q), L); if (!direct) o += text(L - 8, y(q) + 4, v.fmt(q), '', 'end'); });
    a.forEach((r, i) => {
      const cx = L + step * (i + .5), on = i === lit; let bits = ''; const paint = s => on ? tone(s.color) : `color-mix(in srgb,${tone(s.color)} 45%,var(--tile))`;
      if (v.group) {
        const left = cx - (bw * m + 3 * (m - 1)) / 2;
        v.series.forEach((s, j) => {
          const x = left + j * (bw + 3), q = r[s.key]; if (q == null) { if (direct) o += text(x + bw / 2, y(0) - 8, 'n/a'); return; }
          const h = Math.max(1.5, Math.abs(y(q * k) - y(0)));
          bits += `<path d="${bar(x, q < 0 ? y(0) : y(0) - h, bw, h, 4, q >= 0)}" style="fill:${paint(s)}"/>`;
          if (direct) o += text(x + bw / 2, q < 0 ? y(0) + h + 17 : y(0) - h - 8, v.fmt(q), on ? 'on' : '');
        });
      } else {
        const x = cx - bw / 2, total = totalOf(v, r), live = v.series.filter(s => r[s.key]); let acc = 0;
        live.forEach((s, j) => {
          const q = r[s.key] * k, h = Math.max(1.5, Math.abs(y(acc + q) - y(acc))), up = q >= 0, at = up ? y(acc) - h : y(acc), last = j === live.length - 1;
          bits += `<path d="${last ? bar(x, at, bw, h, 4, up) : `M${x} ${at + (h > 4 ? 2 : 0)}h${bw}v${h - (h > 4 ? 2 : 0)}h${-bw}z`}" style="fill:${paint(s)}"/>`; acc += q;
        });
        if (direct || on) o += text(cx, total == null ? y(0) - 8 : total < 0 ? y(total * k) + 17 : y(total * k) - 8, v.fmt(total), on ? 'on' : '');
      }
      o += `${bits}${text(cx, H - 6, shortLabel(r.label, step < 74), on ? 'on' : '')}`;
    });
    o += rule(y(0), L, 'base');
    c.at = px => Math.max(0, Math.min(n - 1, (px - L) / step | 0));
  } else {
    const L = 48, R = 8, t0 = +localDay(a[0].date), t1 = +localDay(a[n - 1].date), x = r => L + (localDay(r.date) - t0) / (t1 - t0 || 1) * (W - L - R), id = svg.dataset.chart;
    lines.forEach(q => { o += rule(y(q), L) + text(L - 8, y(q) + 4, v.fmt(q), '', 'end'); });
    o += rule(y(0), L, 'base') + `<clipPath id="${id}-clip"><rect x="0" y="-20" width="${L + (W - L + 10) * k}" height="${H + 40}"/></clipPath><g clip-path="url(#${id}-clip)">`;
    const stack = a.map(() => 0), ends = [];
    v.series.forEach(s => {
      const p = a.map((r, j) => [r, j]).filter(([r]) => r[s.key] != null), under = stack.slice(); if (!p.length) return;
      if (v.kind === 'area') p.forEach(([r, j]) => { stack[j] += r[s.key]; });
      const at = ([r, j]) => [x(r), y(v.kind === 'area' ? stack[j] : r[s.key])], line = p.map(q => at(q).map(z => z.toFixed(1)).join(','));
      if (v.kind === 'area') o += `<polygon points="${line.concat(p.map(([r, j]) => `${x(r).toFixed(1)},${y(under[j]).toFixed(1)}`).reverse()).join(' ')}" style="fill:${tone(s.color)}" opacity=".18"/>`;
      o += `<polyline points="${line.join(' ')}" style="stroke:${tone(s.color)}"/>`;
      ends.push({ at: at(p.at(-1)), s, name: v.series.length > 1 ? `${s.name} ${v.fmt(p.at(-1)[0][s.key])}` : v.fmt(p.at(-1)[0][s.key]) });
    });
    o += '</g>';
    if (c.t === 1 && c.hot == null) ends.sort((p, q) => p.at[1] - q.at[1]).forEach((e, i) => { o += `<circle cx="${e.at[0]}" cy="${e.at[1]}" r="5" style="fill:${tone(e.s.color)}"/>` + text(i && v.kind === 'lines' ? W : e.at[0] - 10, i ? e.at[1] + (v.kind === 'lines' ? 34 : 22) : Math.max(14, e.at[1] - 10), e.name, 'on halo', 'end'); });
    const ticks = W < 520 ? 3 : 5; for (let j = 0; j < ticks; j++) { const r = a[Math.round(j * (n - 1) / (ticks - 1))]; o += text(j ? j === ticks - 1 ? W : x(r) : L, H - 6, shortDay(r.date), '', j ? j === ticks - 1 ? 'end' : 'middle' : 'start'); }
    if (c.hot != null) { const r = a[c.hot]; let acc = 0; o += `<line class="cursor" x1="${x(r)}" x2="${x(r)}" y1="6" y2="${y(0)}"/>`; v.series.forEach(s => { if (r[s.key] == null) return; acc = v.kind === 'area' ? acc + r[s.key] : r[s.key]; o += `<circle class="dot" cx="${x(r)}" cy="${y(acc)}" r="5.5" style="fill:${tone(s.color)}"/>`; }); }
    c.at = px => { let b = 0; a.forEach((r, i) => { if (Math.abs(x(r) - px) < Math.abs(x(a[b]) - px)) b = i; }); return b; };
  }
  svg.innerHTML = o + `<rect width="${W}" height="${H}" fill="transparent"/>`;
}
const chartSize = new ResizeObserver(es => es.forEach(e => draw(e.target)));
// Each chart draws itself in the first time it is seen.
const seenOnce = new IntersectionObserver(es => es.forEach(e => {
  const c = charts[e.target.dataset.chart]; if (!e.isIntersecting || !c || c.seen) return;
  c.seen = true; seenOnce.unobserve(e.target); if (still) return;
  const t0 = performance.now(), go = now => { if (!e.target.isConnected) return; c.t = Math.min(1, Math.max(0, (now - t0) / 400)); draw(e.target); if (c.t < 1) requestAnimationFrame(go); };
  requestAnimationFrame(go);
}), { threshold: .2 });

/* Pointer, touch and arrow keys */
const showTip = (e, text) => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.max(6, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px'; };
let hotSvg = null;
const point = (svg, i) => { const c = charts[svg.dataset.chart]; if (!c || c.hot === i) return; c.hot = i; draw(svg); readout(svg.closest('figure')); };
const hideTip = () => { tip.hidden = true; if (hotSvg?.isConnected) point(hotSvg, null); hotSvg = null; };
const touch = e => {
  const svg = e.target.closest?.('svg[data-chart]'), el = e.target.closest?.('[data-tip]');
  if (el && e.pointerType === 'mouse') { hideTip(); return showTip(e, el.dataset.tip); }
  if (svg !== hotSvg || !svg) hideTip();
  if (!svg) return;
  const i = charts[svg.dataset.chart].at?.(e.clientX - svg.getBoundingClientRect().left); if (i != null) { hotSvg = svg; point(svg, i); }
};
document.addEventListener('pointermove', touch); document.addEventListener('pointerdown', touch);
document.addEventListener('keydown', e => {
  const svg = e.target.closest?.('svg[data-chart]'), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!svg || !d) return;
  e.preventDefault(); const c = charts[svg.dataset.chart], n = rowsOf(c).length; hotSvg = svg; point(svg, Math.max(0, Math.min(n - 1, (c.hot ?? (d > 0 ? -1 : n)) + d)));
});
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
document.addEventListener('focusout', e => { if (e.target.closest?.('svg[data-chart]')) hideTip(); });

/* Charts used on more than one page */
const quarterView = (tab, title, key, q, fmt, color, note) => ({ tab, title, note, kind: 'bars', fmt, series: [{ key, name: tab, color }], rows: q.map(r => ({ ...r, label: qName(r.q) })) });
const segmentView = (q, series, src, note) => ({ title: 'Revenue by segment', note, kind: 'bars', fmt: usd, src, series, rows: q.map(r => ({ ...r, label: qName(r.q) })) });
function paceChart() {
  const y = thisYear(), p = String(y - 1), cum = yr => { const m = {}; let n = 0; D.launch_history.rows.forEach(r => { if (r[0].startsWith(yr)) m[r[0].slice(5)] = ++n; }); return m; }, a = cum(y), b = cum(p), out = []; let ca = 0, cb = 0;
  const upTo = D.launch_history.as_of.startsWith(y) ? D.launch_history.as_of.slice(5) : '12-31';
  for (let i = 0; i < 365; i++) { const d = new Date(2025, 0, 1 + i), k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; ca = a[k] ?? ca; cb = b[k] ?? cb; const f = `2025-${k}`; out.push({ date: f, label: shortDay(f), a: k <= upTo ? ca : null, b: cb }); }
  return chart('pace', [{ title: `Launches so far, ${y} against ${p}`, note: 'Falcon 9, Falcon Heavy and Starship.', kind: 'lines', fmt: num, src: D.launch_history.src, rows: out, tableRows: out.filter((r, i) => i === 364 || out[i + 1].date.endsWith('-01')), series: [{ key: 'b', name: p, color: 'mute' }, { key: 'a', name: y, color: 'blue' }] }]);
}
function monthChart() {
  const y = thisYear(), last = D.launch_history.as_of.startsWith(y) ? +D.launch_history.as_of.slice(5, 7) : 12, out = [...Array(last)].map((_, i) => ({ label: new Date(2025, i, 1).toLocaleDateString('en-US', { month: 'short' }), west: 0, cape: 0, base: 0 }));
  D.launch_history.rows.filter(r => r[0].startsWith(y)).forEach(r => { out[+r[0].slice(5, 7) - 1][r[2].startsWith('starbase') ? 'base' : /Vandenberg/.test(D.launch_sites.find(s => s.id === r[2])?.site) ? 'west' : 'cape']++; });
  return chart('months', [{ title: `Launches by month, ${y}`, note: 'Counted by launch day in UTC.', kind: 'bars', flat: true, fmt: num, src: D.launch_history.src, rows: out, series: [{ key: 'west', name: 'Vandenberg', color: 'blue' }, { key: 'cape', name: 'Florida', color: 'ink' }, { key: 'base', name: 'Starbase', color: 'mute' }] }]);
}
function versusCharts() {
  const [a, b] = [D.tesla.quarters, D.spacex.quarters], all = [...new Set([...a, ...b].map(r => r.q))].sort(), src = [...new Set([...a, ...b].map(r => r.src))];
  const one = (id, title, key, note) => chart(id, [{ title, note, kind: 'bars', group: true, fmt: usd, src, rows: all.map(q => ({ label: qName(q), t: a.find(r => r.q === q)?.[key], s: b.find(r => r.q === q)?.[key] })), series: [{ key: 't', name: 'Tesla', color: 'ink' }, { key: 's', name: 'SpaceX', color: 'blue' }] }]);
  return `<div class="grid two">${one('vs-revenue', 'Revenue', 'revenue_m', 'All sales in the quarter.')}${one('vs-profit', 'Net income', 'net_income_m', 'A minus sign is a loss.')}</div>`;
}
