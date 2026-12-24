'use strict';
// Optimus: the robot up close, every version, how fast the factories would build it, the rivals, the money and the moved dates. All from optimus.json.
const BOT = [1000, 2579];   // Size of img/optimus.webp, which the points in `parts` are measured on.
const HOURS = 8766;         // In a year.
const botPromises = () => D.promises.items.filter(p => /\bOptimus\b/.test(p.title));
const longTime = years => years >= 1000 ? `${num(Math.round(years / 1000) * 1000)} years` : years >= 20 ? `${Math.round(years)} years` : `${years.toFixed(0)} years`;
const every = perHour => { const s = 3600 / perHour; return s < 90 ? plural(Math.round(s), 'second') : s < 5400 ? plural(Math.round(s / 60), 'minute') : s < 172800 ? plural(Math.round(s / 3600), 'hour') : plural(Math.round(s / 86400), 'day'); };
const pairs = a => `<dl>${a.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

function optimusView() {
  const o = D.optimus, q = lastOf(D.tesla.quarters, 'automotive_m'), news = D.updates.filter(u => /\bOptimus\b/.test(u.title + u.text)).slice(0, 4), cell = m => ({ label: esc(m.label), value: esc(m.value), note: esc(m.note), long: m.value.length > 10 });
  const today = { rows: [{ name: 'Cars', m: q.automotive_m, color: 'c2' }, { name: 'Services', m: q.services_m, color: 'c4' }, { name: 'Energy', m: q.energy_m, color: 'c3' }] }, share = m => `${Math.round(m / today.rows.reduce((a, r) => a + r.m, 0) * 100)}%`;
  const promise = p => p.state === 'open' ? promiseShort(p) : { when: [p.target_text, 'target'], title: `<a href="#promises-${esc(p.id)}">${esc(p.title)}</a>`, line: esc(p.text), status: status(p.state, lateBy(p)) };
  return pageTop({ title: 'Optimus', text: 'Tesla’s humanoid robot. Musk expects it to become the biggest product Tesla has ever made.', lead: num(o.goal.weekly), label: `robots a week is the goal. The first ones are being built now. ${cite(o.goal.src)}`, button: button('#optimus-look', 'Look at it up close'), art: `<div class="bot">${photo('optimus', 'fetchpriority="high"')}</div>`, cap: `${credit('optimus')}, background removed.`, cells: o.glance.map(cell), src: from(o.glance) }) +
    section('Up close', `<div class="tile night lookbox" data-theme="dark"><div class="view"><div class="whole">${photo('optimus', '')}${o.parts.map(p => `<button type="button" class="pin" data-part="${esc(p.id)}" style="left:${+p.at[0]}%;top:${+p.at[1]}%" aria-pressed="false" aria-label="${esc(p.name)}"></button>`).join('')}</div></div><div class="about"><div class="names" role="group" aria-label="Part">${o.parts.map(p => `<button type="button" data-part="${esc(p.id)}" aria-pressed="false">${esc(p.name)}</button>`).join('')}</div><div data-about aria-live="polite"></div></div></div>`, { id: 'look', note: 'Tap a part of the robot to zoom in.' }) +
    section('Every version', `<div class="tile night vers" data-theme="dark" id="vers"><div class="pose"><p></p></div><div class="told">${seg('version', 'Version', o.versions.map(v => [v.id, v.tab]), 'gen1')}<h3></h3><p class="lead-in"></p><div data-facts></div><p class="note"></p></div></div>`, { id: 'versions', note: 'From a person in a suit to the one meant for mass production.' }) +
    section('How fast can Tesla build it?', `<div class="tile night" data-theme="dark" id="army"><div class="figs"><div class="lead"><b></b><span></span></div>${seg('rate', 'Factory', o.rates.map(r => [r.id, r.tab]))}</div><canvas role="img"></canvas><div data-facts></div><p class="note"></p></div>`, { id: 'build', note: 'One small robot is one real robot.' }) +
    section('The road to 20,000 a week', pathOf(o.steps), { id: 'road', note: 'Dates ahead are Tesla’s plans, and they often move.' }) +
    section('The Texas factory', `${slideTile()}<div class="gap">${stats(o.texas.map(cell), from(o.texas))}</div>`, { id: 'texas', note: 'Drag across the photo to go from before to now.' }) +
    section('Where the money could come from', `<div class="grid two"><div class="tile split-money">${tileHead(`Tesla today, ${qName(q.q)}`)}${ring(today, { fmt: share, small: 'in three months' })}<p class="note">Tesla does not report any income from Optimus yet. Source: ${cite(q.src)}.</p></div><div class="tile split-money">${tileHead('What Musk expects one day')}${ring(o.future, { fmt: m => m + '%', big: '80%', small: 'from Optimus' })}<p class="note">${esc(o.future.text)} Source: ${cite(o.future.src)}.</p></div></div>`, { id: 'money' }) +
    section('Against other robots', duelTile('botrace', 'Humanoid robots', o.compare), { id: 'rivals' }) +
    section('What still has to go right', stats(o.hard.map(cell), from(o.hard)), { id: 'hard' }) +
    section('Said and done', `<div class="grid two"><div class="stack"><div class="tile">${tileHead(esc(o.moved.title))}<ol class="shifts">${o.moved.rows.map(r => `<li class="${r.state === 'missed' ? 'gone' : ''}"><span>${monthYear(r.said)}</span><b>${esc(r.target)}</b>${status(r.state === 'missed' ? 'missed' : 'planned', r.state === 'missed' ? 'Passed' : 'Waiting')}</li>`).join('')}</ol><p class="note">When Musk said it, and when he said it would be shown. Sources: ${sourcesOf(o.moved.src)}.</p></div><div class="tile list">${tileHead('Goals that were missed')}${rows(o.missed.map(m => ({ iso: m.date, title: esc(m.title), line: esc(m.text), meta: cite(m.src) })))}</div></div><div class="tile list">${tileHead('Promises', more('#promises', 'All promises'))}${rows([...botPromises()].sort((a, b) => (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || (a.target < b.target ? -1 : 1)).map(promise))}</div></div>`, { id: 'said' }) +
    section('Watch it move', `<div class="tile night watch" data-theme="dark" id="watch"><div class="screen"></div><div class="told">${seg('clip', 'Video', o.videos.map(v => [v.id, v.tab]))}<h3></h3><p class="lead-in"></p><p class="note"></p></div></div>`, { id: 'video', note: 'Tesla’s own videos.' }) +
    (news.length ? section('News', tile(rows(news.map(newsRow)), 'list'), { id: 'news' }) : '') +
    section('How it got here', tile(rows(o.story.map(p => ({ iso: p.date, title: esc(p.title), line: esc(p.text), meta: cite(p.src) }))), 'list'), { id: 'story' });
}

function wireOptimus(arg) {
  const o = D.optimus;
  wireLook(o.parts, o.parts.some(p => p.id === arg) ? arg : ''); wireVersions(o.versions); wireArmy(o); wireSlide(main.querySelector('.compare-box'))(D.xai.views.find(v => v.id === 'gigatexas')); wireDuel('botrace', o.compare); wireClips(o.videos);
  return o.parts.some(p => p.id === arg) ? document.getElementById('look') : arg ? document.getElementById(arg) : null;
}

// Zoom into one part of the photo, or back out to the whole robot.
function wireLook(parts, first) {
  const box = main.querySelector('.lookbox'), body = box.querySelector('.whole'), about = box.querySelector('[data-about]');
  const show = id => {
    const p = parts.find(x => x.id === id); UI.part = p ? id : '';
    body.classList.toggle('in', !!p); body.style.setProperty('--x', `${p ? p.at[0] : 50}%`); body.style.setProperty('--y', `${p ? p.at[1] : 50}%`); body.style.setProperty('--dx', `${p ? 50 - p.at[0] : 0}%`); body.style.setProperty('--dy', `${p ? 50 - p.at[1] : 0}%`);
    box.querySelectorAll('[data-part]').forEach(b => b.setAttribute('aria-pressed', b.dataset.part === id));
    about.innerHTML = p ? `<h3>${esc(p.title)}</h3><p class="lead-in">${esc(p.text)}</p>${pairs(p.facts)}<button type="button" class="btn" data-out>See the whole robot</button><p class="note">Source${p.src.length > 1 ? 's' : ''}: ${sourcesOf(p.src)}. The robot in the photo is the second version.</p>`
      : `<h3>173 cm of motors, sensors and AI</h3><p class="lead-in">It is built to the size of a person, so it can use the tools and places made for people. This one stood in a Tesla showroom in November 2025.</p><p class="note">Height as announced in 2021. Source: ${cite('wiki-optimus')}. ${credit('optimus')}, background removed.</p>`;
  };
  box.addEventListener('click', e => { const b = e.target.closest('[data-part],[data-out]'); if (!b) return; const id = b.dataset.part || ''; show(id === UI.part ? '' : id); if (b.dataset.out != null) box.querySelector('.names button').focus({ preventScroll: true }); });
  show(first || UI.part || '');
}

const LOOKS = { none: ['optimus-gen1', 'shade', 'Only a plan'], dark: ['optimus', 'shade', 'Not shown yet'] };
function wireVersions(a) {
  const box = document.getElementById('vers'), pose = box.querySelector('.pose');
  wireSeg('version', id => {
    const v = a.find(x => x.id === id), [pic, cls, word] = LOOKS[v.look] || [v.look, '', ''];
    pose.className = `pose ${cls}`; pose.innerHTML = `${photo(pic, '')}${word ? `<p>${word}</p>` : ''}`;
    box.querySelector('h3').textContent = v.name; box.querySelector('.lead-in').textContent = v.text; box.querySelector('[data-facts]').innerHTML = pairs(v.facts);
    box.querySelector('.note').innerHTML = `${v.date ? `${day(v.date)}. ` : ''}Source${v.src.length > 1 ? 's' : ''}: ${sourcesOf(v.src)}. ${word ? '' : `${credit(pic)}, background removed.`}`;
  });
}

// As many robots as a factory would build in an hour, each one the same photo made small.
function wireArmy(o) {
  const box = document.getElementById('army'), cv = box.querySelector('canvas'), pic = new Image(); let r, ready, frame; const sizes = {};
  const cars = D.tesla.quarters.findLast(x => x.production), carsHour = cars.production * 4 / HOURS, countOf = x => x.n || Math.round(x.year / HOURS);
  // The photo at the height it is drawn, halved step by step so it stays sharp. A little grey is laid over it, or the black parts would vanish.
  const small = h => sizes[h] ??= (() => {
    let from = pic, w = BOT[0], t = BOT[1]; const end = Math.max(8, Math.round(h * BOT[0] / BOT[1]));
    while (w > end) { w = w / 2 > end ? Math.round(w / 2) : end; t = w === end ? h : Math.round(t / 2); const s = document.createElement('canvas'); s.width = w; s.height = t; const c = s.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, w, t); from = s; }
    const c = from.getContext('2d'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgb(132 150 178/.34)'; c.fillRect(0, 0, w, t); return from;
  })();
  const draw = part => {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), n = countOf(r), ratio = BOT[0] / BOT[1]; if (!W || !ready) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    let rows = 1; while (Math.ceil(n / rows) * (H / rows) * ratio * 1.12 > W) rows++;      // The fewest rows that fit, so each robot is as large as it can be.
    const per = Math.ceil(n / rows), h = H / rows, step = W / per, bot = small(Math.round(h * .92 * dpr)), dw = bot.width / dpr, dh = bot.height / dpr;
    for (let i = 0; i < Math.round(n * part); i++) c.drawImage(bot, Math.round(((i % per) * step + (step - dw) / 2) * dpr) / dpr, Math.round((Math.floor(i / per) * h + h * .04) * dpr) / dpr, dw, dh);
  };
  const play = () => { cancelAnimationFrame(frame); if (still) return draw(1); const t0 = performance.now(), go = now => { const t = Math.min(1, (now - t0) / 900); draw(1 - (1 - t) ** 2); if (t < 1 && cv.isConnected) frame = requestAnimationFrame(go); }; frame = requestAnimationFrame(go); };
  wireSeg('rate', k => {
    r = o.rates.find(x => x.id === k); const n = countOf(r), hour = r.year / HOURS;
    box.querySelector('.lead b').textContent = num(n); box.querySelector('.lead span').textContent = r.label;
    box.querySelector('[data-facts]').innerHTML = pairs([['One every', every(hour)], ['In a week', num(Math.round(r.year / 52.18 / (r.year > 1e6 ? 1000 : r.year > 1e5 ? 100 : 1)) * (r.year > 1e6 ? 1000 : r.year > 1e5 ? 100 : 1))], ['One for every U.S. home would take', longTime(o.homes_m.n * 1e6 / r.year)]]);
    box.querySelector('.note').innerHTML = `For comparison, Tesla built about ${num(Math.round(carsHour))} cars an hour in ${qName(cars.q)}. Hours are counted day and night, all year. Tesla has not said how many robots it has built so far. Sources: ${sourcesOf([...r.src, o.homes_m.src, cars.src])}. ${credit('optimus')}.`;
    cv.setAttribute('aria-label', `${num(n)} small robots`); play();
  });
  pic.onload = () => { ready = true; play(); };
  pic.src = IMG.optimus.file;
  const size = new ResizeObserver(() => draw(1)); size.observe(cv); leaving.push(() => { size.disconnect(); cancelAnimationFrame(frame); });
}

// Nothing is loaded from YouTube or X until the visitor presses play.
function wireClips(a) {
  const box = document.getElementById('watch'), screen = box.querySelector('.screen');
  wireSeg('clip', id => {
    const v = a.find(x => x.id === id), url = v.youtube ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.youtube)}` : v.post_url, site = v.youtube ? 'YouTube' : 'X'; screen.className = 'screen';
    screen.innerHTML = `${photo('optimus-card', '')}<button type="button" class="btn">Play the video</button>`;
    box.querySelector('h3').textContent = v.title; box.querySelector('.lead-in').textContent = v.text; box.querySelector('.note').innerHTML = `${day(v.date)}. The video plays from ${site}. <a href="${safe(url)}">Open it on ${site}</a>`;
    screen.querySelector('button').onclick = async () => {
      if (v.youtube) { screen.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube)}?autoplay=1&rel=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`; return; }
      screen.className = 'screen xpost'; screen.innerHTML = '<p>Loading the post from X</p>'; const fail = () => { if (screen.isConnected) screen.innerHTML = `<p>X did not answer.</p><a class="btn" href="${safe(url)}">Open the post</a>`; };
      try { const x = await loadX(), spot = document.createElement('div'); if (!screen.isConnected) return; screen.append(spot); const el = await x.widgets.createTweet(url.split('/').pop(), spot, { theme: 'dark', conversation: 'none', dnt: true, align: 'center', width: 440 }); el ? screen.querySelector('p')?.remove() : fail(); } catch { fail(); }
    };
  });
}
