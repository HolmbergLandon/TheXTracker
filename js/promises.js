'use strict';
// Musk's public predictions: a guessing card for the settled ones, a dated list for the open ones.
const VERDICT = { 'on-time': ['on', 'On time'], late: ['mid', 'Late'], missed: ['bad', 'Did not happen'] };
const settled = () => D.promises.items.filter(p => p.state !== 'open'), open = () => D.promises.items.filter(p => p.state === 'open');
const link = s => `<a href="${safe(s.url)}">${esc(s.name)}</a>`;
const monthYear = d => localDay(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const gap = (a, b) => { const m = Math.max(1, Math.round((localDay(b) - localDay(a)) / 2629800000)); return m < 24 ? `${m} month${m > 1 ? 's' : ''}` : `${(m / 12).toFixed(m < 100 ? 1 : 0).replace('.0', '')} years`; };
const lateBy = p => p.state === 'late' ? `${gap(p.target, p.done)} late` : p.state === 'on-time' ? 'On time' : 'Did not happen';

// Guesses stay in this browser. Private windows can refuse storage, so every use is guarded.
let guesses = {}; try { guesses = JSON.parse(localStorage.getItem('guesses')) || {}; } catch {}
const keep = () => { try { localStorage.setItem('guesses', JSON.stringify(guesses)); } catch {} };
let deck, shownCard;
function guessCard(box) {
  const all = settled(), left = () => deck.filter(p => !guesses[p.id]), GUESS = [['on-time', 'On time'], ['late', 'Late'], ['missed', 'Never']];
  deck ??= all.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const score = () => { const a = all.filter(p => guesses[p.id]), n = a.filter(p => guesses[p.id] === p.state).length; return a.length ? `${n} right out of ${a.length}` : `${all.length} predictions`; };
  const draw = (p, move) => {
    shownCard = p?.id;
    if (!p) {
      box.innerHTML = `<div class="guess panel end"><p class="over">You have done all ${all.length}</p><h3>${score()}</h3><button type="button" class="btn solid" data-again>Start again</button></div>`;
      box.querySelector('[data-again]').onclick = () => { guesses = {}; deck = null; keep(); guessCard(box); box.querySelector('[data-g]').focus(); };
    } else {
      const g = guesses[p.id], end = [p.target, p.done, p.state === 'missed' ? D.promises.as_of : null].filter(Boolean).sort().at(-1), at = d => `${Math.round((localDay(d) - localDay(p.said)) / (localDay(end) - localDay(p.said)) * 100)}%`;
      box.innerHTML = `<div class="guess panel${g ? ' open' : ''}"><div class="q"><p class="src"><span class="tag">${esc(p.company)}</span> ${esc(p.title)}</p><blockquote>“${esc(p.quote)}”</blockquote><p>Elon Musk, ${day(p.said)}. Target: <b>${esc(p.target_text)}</b>. <span class="src">${link(p.said_src)}</span></p></div>` +
        `<div class="a" aria-live="polite">${g ? `<p class="mark ${g === p.state ? 'yes' : ''}">${g === p.state ? 'You got it' : `You said ${GUESS.find(x => x[0] === g)[1].toLowerCase()}`}</p><h3 class="v-${VERDICT[p.state][0]}">${lateBy(p)}</h3><p>${esc(p.text)}</p><div class="when" aria-hidden="true"><i class="v-${VERDICT[p.state][0]}" style="--a:${p.state === 'on-time' ? '0%' : at(p.target)};--b:${p.state === 'on-time' ? at(p.done) : '100%'}"></i></div><p class="ends"><span>Said ${monthYear(p.said)}</span><span>${p.state === 'missed' ? 'Today' : `Happened ${monthYear(p.done)}${p.state === 'on-time' ? `, target ${monthYear(p.target)}` : ''}`}</span></p><p class="src">${link(p.src)}, ${day(p.as_of)}</p>` : `<p class="over">What happened?</p><div class="pick">${GUESS.map(([v, t]) => `<button type="button" class="btn" data-g="${v}">${t}</button>`).join('')}</div>`}</div>` +
        `<div class="foot"><span>${score()}</span>${g ? `<button type="button" class="btn solid" data-next>${left().length ? 'Next prediction' : 'See your score'}</button>` : left().length > 1 ? '<button type="button" class="skipq" data-skip>Skip</button>' : ''}</div></div>`;
      box.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { guesses[p.id] = b.dataset.g; keep(); draw(p, true); }; });
      box.querySelector('[data-next]')?.addEventListener('click', () => draw(left()[0], true));
      box.querySelector('[data-skip]')?.addEventListener('click', () => { deck.push(deck.splice(deck.indexOf(p), 1)[0]); draw(left()[0], true); });
    }
    if (move) box.querySelector('[data-next],[data-g],[data-again]')?.focus({ preventScroll: true });
  };
  draw(all.find(p => p.id === shownCard) || left()[0]);
}

// What is coming: one line down the page from today, soonest first. Quotes and sources stay folded until asked for.
const dueIn = p => { const n = Math.round((localDay(p.target) - localDay(usDay(Date.now()))) / 864e5); return n < 0 ? 'Past its target' : n === 0 ? 'Due today' : n < 100 ? `${n} day${n > 1 ? 's' : ''} left` : `${gap(usDay(Date.now()), p.target)} left`; };
const proof = p => `<details><summary>${p.quote ? 'His words and sources' : 'Source'}</summary>${p.quote ? `<blockquote>“${esc(p.quote)}”</blockquote>` : ''}<p>${p.said_src ? `Said ${day(p.said)}: ${link(p.said_src)}` : ''}${p.said_src?.url === p.src.url ? '' : `${p.said_src ? '<br>' : ''}Status on ${day(p.as_of)}: ${link(p.src)}`}</p></details>`;
function plans(company) {
  const a = open().filter(p => company === 'all' || p.company === company).sort((x, y) => (x.target || '9') < (y.target || '9') ? -1 : 1), now = usDay(Date.now()), group = p => !p.target ? 'No date yet' : p.target.slice(0, 4) <= now.slice(0, 4) ? `This year` : +p.target.slice(0, 4) > +now.slice(0, 4) + 2 ? 'Later' : p.target.slice(0, 4), names = [...new Set(a.map(group))];
  return `<div class="line"><p class="today">Today, ${day(now)}</p>${names.map(g => `<section><h3>${g}</h3><ol>${a.filter(p => group(p) === g).map(p => `<li class="s-${PILL[p.stage][0]}"><div class="by">${p.target ? `<b>${esc(p.target_text)}</b><span class="${dueIn(p) === 'Past its target' ? 'down' : ''}">${dueIn(p)}</span>` : '<b>No date</b>'}</div><div><h4>${esc(p.title)}</h4><p>${esc(p.text)}</p>${proof(p)}</div><p class="meta"><b>${esc(p.company)}</b>${pill(p.stage)}</p></li>`).join('')}</ol></section>`).join('')}</div>`;
}
// What happened: every settled prediction on one shared set of years. Gray runs from the day he said it to the target, color from there to the day it happened.
function record() {
  const a = [...settled()].sort((x, y) => x.said < y.said ? 1 : -1), from = Math.min(...a.map(p => +p.said.slice(0, 4))), end = D.promises.as_of, t0 = +localDay(`${from}-01-01`), t1 = +localDay(end), x = d => `${Math.max(0, Math.min(100, (localDay(d) - t0) / (t1 - t0) * 100)).toFixed(2)}%`;
  const years = []; for (let y = from + 1; y <= +end.slice(0, 4); y += 3) years.push(y);
  return `<div class="gantt panel"><div class="key"><span><i class="wait"></i>Said, waiting for the target</span><span><i class="v-on"></i>On time</span><span><i class="v-mid"></i>Late</span><span><i class="v-bad"></i>Did not happen</span></div><div class="axis" aria-hidden="true"><div>${years.map(y => `<span style="left:${x(`${y}-01-01`)}">${y}</span>`).join('')}</div></div>` + a.map(p => { const c = VERDICT[p.state][0], stop = p.done || end, early = p.state === 'on-time'; return `<details><summary><span class="name">${esc(p.title)}</span><span class="track2" aria-hidden="true">${years.map(y => `<u style="left:${x(`${y}-01-01`)}"></u>`).join('')}<i class="wait" style="left:${x(p.said)};right:calc(100% - ${x(early ? p.done : p.target)})"></i>${early ? '' : `<i class="v-${c}" style="left:${x(p.target)};right:calc(100% - ${x(stop)})"></i>`}${p.done ? `<em class="v-${c}" style="left:${x(p.done)}"></em>` : ''}</span><span class="res v-${c}">${lateBy(p)}</span></summary><div class="more2"><blockquote>“${esc(p.quote)}”</blockquote><p>${esc(p.text)}</p><p class="src">Said ${day(p.said)}: ${link(p.said_src)}<br>Target ${esc(p.target_text)}${p.done ? `, happened ${day(p.done)}` : ''}: ${link(p.src)}</p></div></details>`; }).join('') + '</div>';
}
function promisesPage() {
  const a = settled(), n = s => a.filter(p => p.state === s).length, by = [...new Set(open().map(p => p.company))].sort((x, y) => open().filter(p => p.company === y).length - open().filter(p => p.company === x).length);
  return hero('liftoff', 'Promises', 'What Elon Musk and his companies say is coming, and how past predictions turned out.', { cls: 'low deep', extra: '<p class="acts"><button type="button" class="btn solid" data-to="coming">What’s coming</button><button type="button" class="btn" data-to="game">Test yourself</button><button type="button" class="btn" data-to="past">What happened</button></p>' }) +
    `<div id="coming">${band(head('What’s coming', `<div id="pfilter">${seg('Company', [['all', 'All', open().length], ...by.map(c => [c, c, open().filter(p => p.company === c).length])], 'all')}</div>`, 'Soonest first.') + '<div id="plans"></div>')}</div>` +
    `<div id="game">${band(head('Did it happen?', '', 'Read the prediction, make your guess, then see the answer.') + '<div id="guess"></div>', 'tight')}</div>` +
    `<div id="past">${band(head('What happened', '', `${a.length} past predictions: ${n('on-time')} on time, ${n('late')} late and ${n('missed')} that did not happen. Open one for his words.`) + record() + '<p class="src foot">A chosen set, not every prediction, so the counts are not a success rate. “Late” means it happened after the target. “Did not happen” means not by the target and not since, or dropped. Most quotes and dates come from <a href="https://twoweeks.lol">twoweeks.lol</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), shortened.</p>', 'tight')}</div>`;
}
function wirePromises() {
  guessCard(document.getElementById('guess'));
  const go = c => { document.getElementById('plans').innerHTML = plans(c); }; onSeg('pfilter', go); go('all');
  main.querySelectorAll('[data-to]').forEach(b => { b.onclick = () => document.getElementById(b.dataset.to).scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); });
}
