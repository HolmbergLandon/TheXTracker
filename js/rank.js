'use strict';
// How Grok ranks against the best model of every big AI lab, on any day since late 2024. From ai_rank.json, Epoch AI's index.
// The scale has no true zero, so scores are shown as dots on a line, never as bars.
const LAB = { SpaceX: 'c4', OpenAI: 'c3', Anthropic: 'c5', Google: 'c1' }, RANK_LOW = 120;
const place = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
// Each lab's best model on a day, best first.
function bestOn(iso) {
  const best = {}; D.ai_rank.models.forEach(m => { if (m.date <= iso && !(best[m.who]?.score >= m.score)) best[m.who] = m; });
  return Object.values(best).sort((a, b) => b.score - a.score);
}
const rankDays = () => { const all = [...new Set(D.ai_rank.models.map(m => m.date))].filter(d => d >= '2024-12-17' && d <= D.ai_rank.as_of); return all.at(-1) === D.ai_rank.as_of ? all : [...all, D.ai_rank.as_of]; };
function rankChart() {
  const labs = ['OpenAI', 'Anthropic', 'Google', 'SpaceX'], rows = rankDays().map(d => { const b = bestOn(d); return { date: d, label: day(d), ...Object.fromEntries(labs.map(w => [w, b.find(m => m.who === w)?.score ?? null])) }; });
  return chart('rank', [{ title: 'Grok and the leaders over time', kind: 'lines', step: true, calendar: true, floor: RANK_LOW, plain: true, src: D.ai_rank.src, fmt: v => v == null ? 'n/a' : v.toFixed(1), axis: v => String(v), rows,
    series: labs.map(w => ({ key: w, name: w === 'SpaceX' ? 'Grok' : w, color: LAB[w] })), note: 'The best score each company had reached by that day.' }]);
}
function rankSection() {
  const a = D.ai_rank, r = a.arena;
  return section('How smart is Grok?', `<div class="grid two"><div class="tile" id="rankbox"><div class="lead"><b></b><span></span></div><p class="passed"></p>
    <div class="when"><button type="button" class="btn" data-play>Play</button><input type="range" min="0" max="${rankDays().length - 1}" step="1" aria-label="Date of the ranking"></div><ol class="ladder"></ol></div>${rankChart()}</div>
    <p class="note gap">The score combines more than ${a.tests} AI tests into one number. Each company’s best model counts. Source: ${cite(a.src)}, ${day(a.as_of)}. On Arena, where people rate AI on real tasks, ${esc(r.name)} is ${place(r.place)} of ${r.of} and ${esc(r.leader)} is first. Source: ${cite(r.src)}, ${day(r.as_of)}.</p>`, { id: 'rank', note: 'Drag the date to replay the race.' });
}
function wireRank() {
  const box = document.getElementById('rankbox'), days = rankDays(), range = box.querySelector('input'), play = box.querySelector('[data-play]'), list = box.querySelector('.ladder'), end = days.length - 1, high = Math.max(...D.ai_rank.models.map(m => m.score)) + 1; let timer;
  const labs = [...new Set(D.ai_rank.models.map(m => m.who))], at = s => (s - RANK_LOW) / (high - RANK_LOW) * 100;
  list.style.setProperty('--n', labs.length); list.innerHTML = labs.map(w => `<li data-who="${esc(w)}" class="${w === 'SpaceX' ? 'us' : ''}" style="--c:${tone(LAB[w] || 'c2')}"><p><b></b><span></span></p><i><s></s></i><b class="n"></b></li>`).join('');
  const show = i => {
    const d = days[i], b = bestOn(d), k = b.findIndex(m => m.who === 'SpaceX'), us = b[k], newest = D.ai_rank.models.findLast(m => m.who === 'SpaceX' && m.date <= d), first = D.ai_rank.models.find(m => m.score > us.score && m.date <= d);
    range.value = i; range.style.setProperty('--at', i / end * 100 + '%'); range.setAttribute('aria-valuetext', `${day(d)}, Grok is ${place(k + 1)}`);
    box.querySelector('.lead b').textContent = place(k + 1); box.querySelector('.lead span').textContent = `Grok’s place among ${b.length} AI companies on ${day(d)}`;
    box.querySelector('.passed').textContent = first ? `${us.name} scored ${us.score.toFixed(1)}. ${first.who} was first to beat that, in ${monthYear(first.date)}.` : `${us.name} led with ${us.score.toFixed(1)}.`;
    if (newest !== us) box.querySelector('.passed').textContent += ` The newest, ${newest.name}, scored ${newest.score.toFixed(1)}.`;
    [...list.children].forEach(li => {
      const n = b.findIndex(m => m.who === li.dataset.who), m = b[n]; li.style.setProperty('--y', n < 0 ? b.length : n); li.classList.toggle('out', !m); li.setAttribute('aria-hidden', !m); if (!m) return;
      li.querySelector('p b').textContent = m.name; li.querySelector('p span').textContent = m.who + (m.limited ? ', partners only' : ''); li.querySelector('.n').textContent = m.score.toFixed(1); li.querySelector('i').style.setProperty('--at', at(m.score) + '%');
    });
  };
  const stop = () => { clearInterval(timer); timer = null; play.textContent = 'Play'; };
  play.onclick = () => { if (timer) return stop(); let i = +range.value >= end ? 0 : +range.value; show(i); play.textContent = 'Stop'; timer = setInterval(() => { show(++i); if (i >= end) stop(); }, 320); };
  range.addEventListener('input', () => { stop(); show(+range.value); }); leaving.push(stop); show(end);
}
