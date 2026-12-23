'use strict';
// Charts. chart(id, views) registers one or more views; more than one adds buttons to switch between them.
// view: {tab, title, sub, kind:'bars'|'area'|'lines', series:[{key,name,color}], rows:[{label, ...}], fmt, headline, ranges:[[name, days]]}
const charts = {}, COL = { white: 'var(--white)', blue: 'var(--blue)', gold: 'var(--s-gold)', teal: 'var(--teal)', dim: '#6d6d74' };

function chart(id, views) {
  charts[id] = { views, tab: 0, range: 0, hot: null };
  const v = views[0];
  return `<figure data-fig="${id}"><div class="fh"><div><h3 data-t></h3><div class="big" data-big></div></div>${views.length > 1 ? seg('Measure', views.map((x, i) => [String(i), x.tab]), '0') : ''}${v.ranges ? seg('Range', v.ranges.map((x, i) => [String(i), x[0]]), '0').replace('class="seg"', 'class="seg" data-range') : ''}</div><p class="src" data-sub></p><div class="leg" data-leg></div><svg data-chart="${id}" role="img"></svg><details><summary>Show as a table</summary><div class="scroll" data-tab></div></details><span class="src" data-src></span></figure>`;
}
const rowsOf = c => { const v = c.views[c.tab], d = v.ranges?.[c.range]?.[1]; if (!d) return v.rows; const end = +localDay(v.rows.at(-1).date); return v.rows.filter(r => end - localDay(r.date) <= d * 864e5); };
function fillChart(fig) {
  const c = charts[fig.dataset.fig], v = c.views[c.tab], rows = rowsOf(c), q = s => fig.querySelector(s);
  q('[data-t]').textContent = v.title; q('[data-big]').textContent = v.headline ? v.headline(rows) : ''; q('[data-sub]').textContent = v.sub || '';
  q('[data-leg]').innerHTML = v.series.length > 1 ? v.series.map(s => `<span><i style="background:${COL[s.color]}"></i>${esc(s.name)}</span>`).join('') : '';
  const tr = v.tableRows || rows;
  q('[data-tab]').innerHTML = table(['Period', ...v.series.map(s => esc(s.name))], tr.map(r => [esc(r.label), ...v.series.map(s => v.fmt(r[s.key]))]), '');
  q('[data-src]').innerHTML = [...new Set([].concat(v.src || rows.map(r => r.src)).filter(Boolean))].map(s => cite(s)).join(', ');
  const svg = q('svg'); svg.setAttribute('aria-label', `${v.title}. The table below has every value.`); draw(svg);
}
function draw(svg) {
  const c = charts[svg.dataset.chart]; if (!c) return;
  const v = c.views[c.tab], rows = rowsOf(c), W = svg.clientWidth, H = 300, T = 24, B = 30, n = rows.length; if (!W || !n) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const t = (x, y, s, cls = '', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${esc(s)}</text>`;
  const stack = v.kind !== 'lines', tot = r => stack ? v.series.reduce((a, s) => a + (r[s.key] || 0), 0) : Math.max(...v.series.map(s => r[s.key] || 0));
  const vals = rows.map(tot), max = Math.max(0, ...vals), min = Math.min(0, ...vals), pad = min < 0 ? 20 : 0;
  const y = a => T + (max - a) / (max - min || 1) * (H - T - B - pad);
  let o = '';
  if (v.kind === 'bars') {
    const step = W / n, w = Math.min(84, step * .64);
    rows.forEach((r, i) => {
      const cx = step * (i + .5), x = cx - w / 2, empty = v.series.every(s => r[s.key] == null); let acc = 0;
      v.series.forEach((s, k) => {
        const q = r[s.key]; if (!q) return;
        const a = y(Math.max(acc, acc + q)), h = Math.max(1, Math.abs(y(acc + q) - y(acc)) - (k ? 2 : 0)), rr = k === v.series.length - 1 ? Math.min(4, h) : 0, f = COL[s.color]; acc += q;
        o += q > 0 ? `<path d="M${x} ${a + h}V${a + rr}q0 ${-rr} ${rr} ${-rr}h${w - 2 * rr}q${rr} 0 ${rr} ${rr}V${a + h}z" fill="${f}" opacity="${c.hot == null || c.hot === i ? 1 : .45}"/>` : `<path d="M${x} ${a}V${a + h - rr}q0 ${rr} ${rr} ${rr}h${w - 2 * rr}q${rr} 0 ${rr} ${-rr}V${a}z" fill="var(--bad)" opacity="${c.hot == null || c.hot === i ? 1 : .45}"/>`;
      });
      o += empty ? t(cx, y(0) - 9, 'n/a') : t(cx, vals[i] < 0 ? y(vals[i]) + 17 : y(vals[i]) - 9, v.fmt(vals[i]), 'v');
      o += t(cx, H - 7, step < 66 ? r.label.replace(/ 20/, ' ’') : r.label);
    });
    o += `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#4a4a50"/>`;
    c.at = px => Math.max(0, Math.min(n - 1, px / step | 0));
  } else {
    const t0 = +localDay(rows[0].date), t1 = +localDay(rows[n - 1].date), x = r => (localDay(r.date) - t0) / (t1 - t0 || 1) * (W - 6) + 1;
    for (let k = 1; k <= 3; k++) { const g = niceStep(max) * k; if (g < max) o += `<line x1="0" x2="${W}" y1="${y(g)}" y2="${y(g)}" stroke="var(--rule)"/>` ; }
    if (v.kind === 'area') {
      const base = rows.map(() => 0);
      v.series.forEach(s => {
        const lo = base.slice(); rows.forEach((r, i) => base[i] += r[s.key] || 0);
        const up = rows.map((r, i) => `${x(r)},${y(base[i])}`), dn = rows.map((r, i) => `${x(r)},${y(lo[i])}`).reverse();
        o += `<polygon points="${up.concat(dn).join(' ')}" fill="${COL[s.color]}" opacity=".34"/><polyline points="${up.join(' ')}" fill="none" stroke="${COL[s.color]}" stroke-width="2.5" stroke-linejoin="round"/>`;
      });
    } else v.series.forEach(s => { const p = rows.filter(r => r[s.key] != null); o += `<polyline points="${p.map(r => `${x(r)},${y(r[s.key])}`).join(' ')}" fill="none" stroke="${COL[s.color]}" stroke-width="2.5" stroke-linejoin="round"/>`; const e = p.at(-1); o += `<circle cx="${x(e)}" cy="${y(e[s.key])}" r="4.5" fill="${COL[s.color]}" stroke="var(--bg)" stroke-width="2"/>`; });
    for (let k = 1; k <= 3; k++) { const g = niceStep(max) * k; if (g < max) o += t(0, y(g) - 6, v.fmt(g), '', 'start'); }
    const ticks = W < 520 ? 3 : 5; for (let k = 0; k < ticks; k++) { const r = rows[Math.round(k * (n - 1) / (ticks - 1))]; o += t(k === 0 ? 0 : k === ticks - 1 ? W : x(r), H - 7, r.tick || shortDay(r.date), '', k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle'); }
    if (c.hot != null && rows[c.hot]) { const r = rows[c.hot]; o += `<line x1="${x(r)}" x2="${x(r)}" y1="${T - 10}" y2="${y(0)}" stroke="#8a8a90"/>`; let acc = 0; v.series.forEach(s => { if (r[s.key] == null) return; acc = stack ? acc + r[s.key] : r[s.key]; o += `<circle cx="${x(r)}" cy="${y(acc)}" r="5" fill="${COL[s.color]}" stroke="var(--bg)" stroke-width="2"/>`; }); }
    c.at = px => { let b = 0; rows.forEach((r, i) => { if (Math.abs(x(r) - px) < Math.abs(x(rows[b]) - px)) b = i; }); return b; };
  }
  svg.innerHTML = o + `<rect width="${W}" height="${H}" fill="transparent"/>`;
}
const niceStep = m => { const s = m / 3, p = 10 ** Math.floor(Math.log10(s || 1)); return [1, 2, 5, 10].map(k => k * p).filter(k => k <= s).at(-1) || p; };

const showTip = (e, text) => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.max(6, Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + 'px'; };
let hotSvg = null;
const hideTip = () => { tip.hidden = true; if (hotSvg) { const c = charts[hotSvg.dataset.chart]; if (c && c.hot != null) { c.hot = null; draw(hotSvg); } hotSvg = null; } };
document.addEventListener('pointermove', e => {
  const svg = e.target.closest?.('svg[data-chart]'), el = e.target.closest?.('[data-tip]');
  if (el) { hideTip(); return showTip(e, el.dataset.tip); }
  if (!svg) return hideTip();
  if (hotSvg && hotSvg !== svg) hideTip();
  const c = charts[svg.dataset.chart], v = c.views[c.tab], i = c.at?.(e.clientX - svg.getBoundingClientRect().left); if (i == null) return;
  if (c.hot !== i) { c.hot = i; draw(svg); } hotSvg = svg;
  const r = rowsOf(c)[i], total = v.series.length > 1 && v.kind !== 'lines' ? [`Total: ${v.fmt(v.series.reduce((a, s) => a + (r[s.key] || 0), 0))}`] : [];
  showTip(e, [r.label, ...v.series.filter(s => r[s.key] != null).map(s => `${s.name}: ${v.fmt(r[s.key])}`), ...total].join('\n'));
});
addEventListener('scroll', hideTip, { passive: true });

const quarterView = (tab, title, key, q, fmt, sub) => ({ tab, title, sub, kind: 'bars', fmt, series: [{ key, name: tab, color: 'white' }], rows: q.map(r => ({ ...r, label: qName(r.q) })) });

// A year of launches, one square a day.
function calendar(year) {
  const by = {}; D.launch_history.rows.forEach(([d, v, , , m]) => { if (d.startsWith(year)) (by[d] ??= []).push(`${m} (${v})`); });
  const s = 13, first = new Date(+year, 0, 1), off = first.getDay(); let o = '', m = -1;
  for (let i = 0; ; i++) {
    const d = new Date(+year, 0, 1 + i); if (d.getFullYear() !== +year) break;
    const k = `${year}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, col = (i + off) / 7 | 0, a = by[k] || [];
    if (d.getMonth() !== m) { m = d.getMonth(); o += `<text x="${col * (s + 2)}" y="11">${d.toLocaleDateString('en-US', { month: 'short' })}</text>`; }
    o += `<rect x="${col * (s + 2)}" y="${18 + d.getDay() * (s + 2)}" width="${s}" height="${s}" rx="2.5" fill="${['#1d1d20', '#8a6b2f', '#c99c48', '#f6d595'][Math.min(3, a.length)]}" ${a.length ? `data-tip="${esc([day(k), ...a].join('\n'))}"` : ''}/>`;
  }
  const n = Object.values(by).flat().length;
  return `<div class="scroll"><figure class="cal"><svg viewBox="0 0 ${54 * (s + 2)} ${18 + 7 * (s + 2)}" role="img" aria-label="${n} launches in ${year}, shown by day">${o}</svg></figure></div><div class="leg" style="margin-top:14px"><span>${n} launches on ${Object.keys(by).length} days</span><span><i style="background:#8a6b2f"></i>1</span><span><i style="background:#c99c48"></i>2</span><span><i style="background:#f6d595"></i>3 or more</span></div>`;
}
