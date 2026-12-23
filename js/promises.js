'use strict';
// Musk's public predictions: a guessing card for the settled ones, a dated list for the open ones.
const VERDICT = { 'on-time': ['on', 'On time'], late: ['mid', 'Late'], missed: ['bad', 'Did not happen'] };
const verdict = s => `<span class="pill ${VERDICT[s][0]}">${VERDICT[s][1]}</span>`;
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

// Open plans, soonest first. A target that has passed says so by itself, until the daily update settles it.
const dueIn = p => { const n = Math.round((localDay(p.target) - localDay(usDay(Date.now()))) / 864e5); return n < 0 ? 'Past its target' : n === 0 ? 'Due today' : n < 100 ? `${n} day${n > 1 ? 's' : ''} left` : `${gap(usDay(Date.now()), p.target)} left`; };
const planGroups = () => { const y = +usDay(Date.now()).slice(0, 4); return [[`By the end of ${y}`, p => p.target && +p.target.slice(0, 4) <= y], [String(y + 1), p => (p.target || p.target_text).includes(y + 1)], ['Further out', p => p.target], ['No date yet', () => true]]; };
function plans(company) {
  let rest = open().filter(p => company === 'all' || p.company === company).sort((a, b) => (a.target || '9') < (b.target || '9') ? -1 : 1);
  return planGroups().map(([t, fits]) => { const a = rest.filter(fits); rest = rest.filter(p => !fits(p)); return a.length ? `<h3 class="gap">${t}</h3><div class="cards plans">${a.map(p => `<article class="card panel"><p class="src"><span class="tag">${esc(p.company)}</span>${pill(p.stage)}</p><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p><p class="due"><b>${esc(p.target_text)}</b>${p.target ? `<span class="${dueIn(p) === 'Past its target' ? 'down' : ''}">${dueIn(p)}</span>` : ''}</p><p class="src">${p.said_src ? `Musk, ${day(p.said)}: ${link(p.said_src)}. ` : ''}${p.said_src?.url === p.src.url ? '' : `${p.said_src ? 'Status' : 'Source'}: ${link(p.src)}, ${day(p.as_of)}`}</p></article>`).join('')}</div>` : ''; }).join('');
}
function promisesPage() {
  const a = settled(), n = s => a.filter(p => p.state === s).length, by = [...new Set(open().map(p => p.company))];
  return hero('liftoff', 'Promises', 'What Elon Musk said would happen, what did, and what is still to come.', { cls: 'low deep', nums: strip([['Still open', open().length, 'plans and predictions'], ['On time', n('on-time'), `of ${a.length} settled`], ['Late', n('late'), 'but it happened'], ['Did not happen', n('missed'), 'by the target']]) }) +
    band(head('Did it happen?', '', 'Read the prediction, make your guess, then see the answer.') + '<div id="guess"></div>') +
    band(head('In the works', `<div id="pfilter">${seg('Company', [['all', 'All', open().length], ...by.map(c => [c, c, open().filter(p => p.company === c).length])], 'all')}</div>`, 'What the companies are building or have planned, soonest first.') + '<div id="plans"></div>', 'tight') +
    band(head('The record', '', 'Every settled prediction here, with the answer.') + `<details class="record"><summary class="btn">Show all ${a.length} answers</summary>${table(['Prediction', 'Said', 'Target', 'Result', 'What happened'], [...a].sort((x, y) => x.said < y.said ? 1 : -1).map(p => [`<strong>${esc(p.title)}</strong><small>${esc(p.company)}</small>`, `<span class="nw">${day(p.said)}</span><small class="src">${link(p.said_src)}</small>`, esc(p.target_text), `${verdict(p.state)}${p.state === 'late' ? `<small>by ${gap(p.target, p.done)}</small>` : ''}`, `${esc(p.text)} <small class="src">${link(p.src)}</small>`]), 'stack')}</details><p class="src foot">A chosen set of ${a.length}, not every prediction, so the counts are not a success rate. “Late” means it happened after the target, and “did not happen” means not by the target and not since, or dropped. Most quotes and dates come from <a href="https://twoweeks.lol">twoweeks.lol</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), shortened.</p>`, 'tight');
}
function wirePromises() {
  guessCard(document.getElementById('guess'));
  const go = c => { document.getElementById('plans').innerHTML = plans(c); }; onSeg('pfilter', go); go('all');
}
