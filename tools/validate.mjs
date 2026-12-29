// Checks data/ and img/photos.json against DATA-FORMAT.md. Run: node tools/validate.mjs
import { readFileSync } from 'node:fs';
const dir = new URL('../data/', import.meta.url), bad = [], D = {};
const err = (w, m) => bad.push(`${w}: ${m}`);
for (const f of ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies', 'starship_fleet', 'falcon_fleet', 'launch_sites', 'spacex_sites', 'launch_history', 'launch_years', 'robotaxi_coverage', 'coverage_history', 'robotaxi_miles', 'miles_past', 'scale', 'xai', 'ai_rank', 'ai_models', 'optimus', 'safety_report', 'tesla_cities', 'promises', '../img/photos.json']) {
  try { D[f.replace(/^.*\/|\.\w+$/g, '')] = JSON.parse(readFileSync(new URL(/\.\w+$/.test(f) ? f : f + '.json', dir), 'utf8')); } catch (e) { err(f, e.message); }
}
if (!bad.length) {
  const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d));
  const src = (w, id) => D.sources[id] || err(w, `unknown source "${id}"`);
  const past = (w, d) => isDate(d) ? d > today && err(w, `date in the future: ${d}`) : err(w, `bad date "${d}"`);
  const numOrNull = (w, o, ks) => ks.forEach(k => k === 'models' || o[k] === null || Number.isFinite(o[k]) || err(w, `${k} must be a number or null`));
  const text = (w, o, ks) => ks.forEach(k => typeof o[k] === 'string' && o[k].trim() || err(w, `${k} is empty`));
  const oneOf = (w, v, l) => l.includes(v) || err(w, `"${v}" is not one of ${l.join(', ')}`);
  const sorted = (w, a, dir) => a.every((x, i) => !i || (dir > 0 ? a[i - 1] <= x : a[i - 1] >= x)) || err(w, dir > 0 ? 'must be oldest first' : 'must be newest first');
  const uniq = (w, a) => new Set(a).size === a.length || err(w, 'has duplicates');
  const metric = (w, m) => { text(w, m, ['id', 'label', 'display']); numOrNull(w, m, ['value']); past(w, m.as_of); src(w, m.src); };
  const roll = (w, r) => { text(w, r, ['name', 'text']); oneOf(w, r.status, ['live', 'ramping', 'testing', 'planned', 'delayed']); past(w, r.as_of); src(w, r.src); };

  if (isNaN(new Date(D.meta.updated))) err('meta', 'bad updated time');
  text('meta.headline', D.meta.headline ?? {}, ['title', 'text']); src('meta.headline', D.meta.headline?.src);
  const home = JSON.parse(readFileSync(new URL('../img/home.json', import.meta.url)));
  if (!home[D.meta.headline?.theme]) err('meta.headline', `theme must be one of ${Object.keys(home).join(', ')}`);
  for (const [k, h] of Object.entries(home)) if (!D.photos[h.photo]) err('img/home.json ' + k, 'photo is not in photos.json');
  for (const [k, s] of Object.entries(D.sources)) { /^https:\/\//.test(s.url) || err('sources.' + k, 'url must be https'); text('sources.' + k, s, ['name']); }
  D.updates.forEach((u, i) => { const w = `updates[${i}]`; past(w, u.date); text(w, u, ['title', 'text']); src(w, u.src); oneOf(w, u.topic, ['tesla', 'spacex', 'robotaxi', 'launch', 'filing', 'other']); });
  sorted('updates', D.updates.map(u => u.date), -1);
  for (const [k, s] of Object.entries(D.stocks)) { for (const f of ['close', 'prev_close', 'market_cap']) if (!(s[f] > 0)) err('stocks.' + k, `${f} must be above zero`); past('stocks.' + k, s.as_of); past('stocks.' + k, s.market_cap_as_of); src('stocks.' + k, s.src); src('stocks.' + k, s.market_cap_src); if (Math.abs(s.close / s.prev_close - 1) > .3) err('stocks.' + k, 'moved over 30% in a day, check it'); }
  for (const c of ['tesla', 'spacex']) {
    D[c].latest.forEach(m => metric(`${c}.latest.${m.id}`, m)); D[c].rollouts.forEach(r => roll(`${c}.rollouts.${r.name}`, r));
    const q = D[c].quarters.map(x => x.q); sorted(c + '.quarters', q, 1); uniq(c + '.quarters', q);
    D[c].quarters.forEach(x => { /^\d{4}-Q[1-4]$/.test(x.q) || err(c, `bad quarter ${x.q}`); const { q: _, src: s, ...n } = x; numOrNull(`${c}.${x.q}`, n, Object.keys(n)); if (Object.values(n).some(v => v !== null)) src(`${c}.${x.q}`, s); });
  }
  D.spacex.quarters.forEach(x => { if (x.revenue_m !== null && Math.abs(x.ai_m + x.connectivity_m + x.space_m - x.revenue_m) > 5) err('spacex.' + x.q, 'segments do not add up to revenue'); });
  D.tesla.quarters.forEach(x => { if (x.revenue_m !== null && Math.abs(x.automotive_m + x.energy_m + x.services_m - x.revenue_m) > 5) err('tesla.' + x.q, 'automotive, energy and services do not add up to revenue'); });
  D.spacex.starship.forEach(f => { const w = 'starship ' + f.n; past(w, f.date); src(w, f.src); oneOf(w, f.launch, ['success', 'failure', 'planned']); for (const k of ['booster_result', 'ship_result']) oneOf(w, f[k], ['caught', 'splashdown', 'lost', 'none', 'planned']); });
  const R = D.robotaxi;
  R.cities.forEach(c => { const w = 'city ' + c.name; oneOf(w, c.status, ['driverless', 'safety-driver', 'live', 'announced']); past(w, c.as_of); if (c.since) past(w, c.since); src(w, c.src); Array.isArray(c.vehicles) || err(w, 'vehicles must be a list'); });
  R.fleet_history.forEach(h => { const w = 'fleet ' + h.date; past(w, h.date); src(w, h.src); if (h.cybercab + h.model_y + h.unlabeled !== h.total) err(w, 'parts do not add up to total'); });
  sorted('fleet_history', R.fleet_history.map(h => h.date), 1); uniq('fleet_history', R.fleet_history.map(h => h.date));
  [...R.metrics, ...R.safety].forEach(m => metric('robotaxi.' + m.id, m)); R.timeline.forEach(t => { past('timeline', t.date); src('timeline', t.src); });
  const L = [...D.launches.upcoming, ...D.launches.recent]; uniq('launches', L.map(l => l.id)); past('launches', D.launches.as_of);
  L.forEach(l => { const w = 'launch ' + l.id; text(w, l, ['id', 'mission', 'vehicle', 'site']); /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(l.net) && !isNaN(new Date(l.net)) || err(w, 'net must be UTC time ending in Z'); oneOf(w, l.precision, ['time', 'day', 'month', 'quarter']); src(w, l.src); });
  const C = D.launches.counts; past('launches.counts', C.as_of); src('launches.counts', C.src); if (C.falcon_9 + C.falcon_heavy + C.starship !== C.total) err('launches.counts', 'parts do not add up to total');
  D.launches.upcoming.forEach(l => oneOf(l.id, l.status, ['go', 'tbc', 'tbd'])); D.launches.recent.forEach(l => oneOf(l.id, l.status, ['success', 'failure', 'partial']));
  D.filings.forEach((f, i) => { const w = `filings[${i}]`; oneOf(w, f.company, ['Tesla', 'SpaceX']); past(w, f.filed); text(w, f, ['form', 'title']); f.url?.startsWith('https://www.sec.gov/') || err(w, 'url must be on sec.gov'); });
  sorted('filings', D.filings.map(f => f.filed), -1); uniq('filings', D.filings.map(f => f.url));
  D.companies.forEach(c => { text('company', c, ['name', 'what', 'status']); past(c.name, c.as_of); src(c.name, c.src); });
}
if (!bad.length) checkMore();
function checkMore() {
  const src = (w, id) => D.sources[id] || err(w, `unknown source "${id}"`), today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const past = (w, d) => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)) ? d > today && err(w, `date in the future: ${d}`) : err(w, `bad date "${d}"`);
  const oneOf = (w, v, l) => l.includes(v) || err(w, `"${v}" is not one of ${l.join(', ')}`), uniq = (w, a) => new Set(a).size === a.length || err(w, 'has duplicates');
  const spot = (w, o) => o.lon > -180 && o.lon < 180 && o.lat > -90 && o.lat < 90 || err(w, 'needs lon and lat');
  const F = D.starship_fleet; past('starship_fleet', F.as_of); uniq('starship_fleet', F.vehicles.map(v => v.id));
  F.vehicles.forEach(v => { oneOf(v.id, v.kind, ['ship', 'booster']); oneOf(v.id, v.stage, ['building', 'stacked', 'testing', 'recovered', 'expended']); past(v.id, v.as_of); src(v.id, v.src); v.note?.trim() || err(v.id, 'note is empty'); /^https:\/\//.test(v.url) || err(v.id, 'url must be https'); if (v.post_url && !/^https:\/\/x\.com\/\w+\/status\/\d+$/.test(v.post_url)) err(v.id, 'post_url must look like https://x.com/name/status/123'); });
  const B = D.falcon_fleet; past('falcon_fleet', B.as_of); src('falcon_fleet', B.src); uniq('falcon_fleet', B.boosters.map(b => b.id));
  B.boosters.forEach(b => { b.flights >= b.landings && b.landings >= 0 || err(b.id, 'landings cannot exceed flights'); if (b.last_flight) past(b.id, b.last_flight); });
  D.launch_sites.forEach(s => { spot(s.id, s); oneOf(s.id, s.status, ['active', 'idle', 'construction']); past(s.id, s.as_of); src(s.id, s.src); });
  const X = D.spacex_sites; uniq('spacex_sites', [...X.areas, ...X.places, ...D.launch_sites].map(x => x.id));
  [...X.areas, ...X.places].forEach(x => { const w = 'spacex_sites ' + x.id; spot(w, x); oneOf(w, x.status, ['active', 'construction', 'planned', 'idle']); past(w, x.as_of); src(w, x.src); x.text?.trim() || err(w, 'text is empty'); });
  X.places.forEach(p => { oneOf(p.id, p.kind, ['launch', 'build', 'test']); oneOf(p.id, p.area, X.areas.map(a => a.id)); });
  D.launch_sites.forEach(s => Object.values(X.pads).flat().includes(s.id) || err('spacex_sites.pads', `pad ${s.id} is in launch_sites.json but not on the map`));
  F.vehicles.forEach(v => { if (v.location && !X.places.some(p => p.match?.includes(v.location))) err(v.id, `location "${v.location}" matches no place in spacex_sites.json, so it is missing from the map`); });
  const YC = D.launch_years; src('launch_years', YC.src); for (let y = 2006; y < D.launches.counts.year; y++) { const a = YC.years[y]; if (!a && !D.launch_history.rows.some(r => r[0].startsWith(y))) err('launch_years', `${y} is missing`); if (a && (a.length !== 12 || a.some(n => !(n >= 0)))) err('launch_years', `${y} needs 12 monthly counts`); }
  D.tesla.quarters.forEach(q => { if (q.models && ['model_y', 'model_3', 'cybertruck', 'other'].reduce((t, k) => t + q.models[k], 0) !== q.deliveries) err('tesla ' + q.q, 'models do not add up to deliveries'); });
  const K = D.ai_rank; past('ai_rank', K.as_of); src('ai_rank', K.src); past('ai_rank.arena', K.arena.as_of); src('ai_rank.arena', K.arena.src);
  if (!(K.arena.place > 0 && K.arena.place <= K.arena.of)) err('ai_rank.arena', 'place must be between 1 and of');
  K.models.forEach((m, i) => { const w = 'ai_rank ' + m.name; past(w, m.date); if (!m.who || !m.name) err(w, 'needs who and name'); if (!(m.score > 100 && m.score < 300)) err(w, 'score looks wrong'); if (i && m.date < K.models[i - 1].date) err(w, 'dates are out of order'); });
  if (new Set(K.models.map(m => m.who + m.name + m.date)).size !== K.models.length) err('ai_rank', 'the same model is listed twice');
  for (const w of ['SpaceX', 'OpenAI', 'Anthropic', 'Google']) if (!K.models.some(m => m.who === w)) err('ai_rank', `${w} is missing`);
  const AM = D.ai_models, LABS = ['SpaceX', 'OpenAI', 'Anthropic', 'Google', 'DeepSeek']; past('ai_models', AM.as_of); past('ai_models.checked', AM.checked); src('ai_models', AM.src);
  AM.models.forEach((m, i) => { const w = 'ai_models ' + m.name; past(w, m.date); LABS.includes(m.who) || err(w, 'unknown company'); m.name?.trim() || err(w, 'needs a name'); if (m.score !== null && !(m.score >= 100 && m.score < 300)) err(w, 'score must be null or a number from 100 to 300'); if (m.score === null || m.src) src(w, m.src); if (i && m.date < AM.models[i - 1].date) err(w, 'dates are out of order'); });
  uniq('ai_models', AM.models.map(m => m.name)); LABS.forEach(w => AM.models.some(m => m.who === w) || err('ai_models', `${w} is missing`));
  K.models.forEach(m => { if (LABS.includes(m.who) && !AM.models.some(z => z.who === m.who && z.score === m.score)) err('ai_models', `${m.name} (${m.score}) is in ai_rank.json but not here`); });
  const A = D.xai; past('xai', A.as_of);
  A.quarters.forEach(q => { ['compute_gw', 'capex_m', 'operating_m'].forEach(k => q[k] === null || Number.isFinite(q[k]) || err('xai ' + q.q, `${k} must be a number or null`)); src('xai ' + q.q, q.src); });
  [...A.users, ...A.customers].forEach(x => { past('xai ' + (x.label || x.name), x.as_of); src('xai', x.src); });
  [...A.models, ...A.power, ...A.story].forEach(x => { past('xai ' + (x.name || x.title), x.date); src('xai', x.src); });
  const inOrder = (w, a) => a.every((x, i) => !i || a[i - 1].date <= x.date) || err(w, 'dates are out of order'); inOrder('xai.models', A.models); inOrder('xai.power', [...A.power].reverse()); inOrder('xai.story', [...A.story].reverse());
  const upBy = (w, a, k) => a.every((r, i) => (r[k] > 0 || err(w, `${k} must be a number above zero`)) && (!i || a[i - 1][k] <= r[k] || err(w, `${k} went down`)));
  inOrder('xai.growth', A.growth.rows); ['gpus_k', 'mw', 'cost_b'].forEach(k => upBy('xai.growth', A.growth.rows, k)); src('xai.growth', A.growth.src);
  if (!A.growth.rows.some(r => r.date <= A.as_of)) err('xai.growth', 'needs a row that has already happened');
  past('xai.sites', A.sites.as_of); src('xai.sites', A.sites.src); A.sites.rows.forEach(r => { r.now_mw > 0 || r.plan_mw > 0 || err('xai site ' + r.name, 'needs now_mw or plan_mw'); if (r.plan_mw && !r.plan_by) err('xai site ' + r.name, 'plan_mw needs plan_by'); });
  A.rivals.forEach(v => { past('xai rivals ' + v.id, v.as_of); v.src.forEach(x => src('xai rivals', x)); v.rows.some(r => r.who === 'SpaceX') || err('xai rivals ' + v.id, 'Grok is missing'); v.rows.forEach(r => r.n > 0 || err('xai rivals ' + v.id, `${r.name} needs n`)); });
  src('xai.money', A.money.src); { const all = A.money.rows.reduce((t, r) => t + r.m, 0), said = D.spacex.quarters.find(q => q.q === A.money.q)?.ai_m; if (said && Math.abs(all - said) > 10) err('xai.money', `adds up to ${all}, but AI revenue for ${A.money.q} is ${said}`); }
  A.ahead.forEach(v => { v.src.forEach(x => src('xai ahead', x)); v.rows.forEach(r => r.n > 0 || err('xai ahead ' + v.id, `${r.name} needs n`)); }); src('xai terafab size', A.terafab.size.src);
  A.colossus.forEach(c => { oneOf('xai ' + c.name, c.status, ['active', 'construction', 'planned']); c.gpus > 0 || err('xai ' + c.name, 'needs gpus'); src('xai', c.src); });
  [...A.next, ...A.terafab.steps, ...A.views].forEach(x => { x.text?.trim() || err('xai ' + (x.name || x.title), 'text is empty'); src('xai', x.src); }); A.terafab.src.forEach(x => src('xai', x));
  const O = D.optimus, many = (w, a) => a.length ? a.forEach(x => src(w, x)) : err(w, 'needs a source'); past('optimus', O.as_of); O.goal.weekly > 0 || err('optimus.goal', 'weekly must be above zero'); src('optimus.goal', O.goal.src);
  [...O.glance, ...O.texas, ...O.hard].forEach(m => { const w = 'optimus ' + m.label; m.value?.trim() || err(w, 'value is empty'); past(w, m.as_of); src(w, m.src); });
  uniq('optimus.parts', O.parts.map(p => p.id)); O.parts.forEach(p => { p.at.length === 2 && p.at.every(n => n >= 0 && n <= 100) || err('optimus part ' + p.id, 'at needs two percentages'); many('optimus part ' + p.id, p.src); });
  uniq('optimus.versions', O.versions.map(v => v.id)); O.versions.forEach(v => { const w = 'optimus version ' + v.id; if (v.date) past(w, v.date); ['none', 'dark'].includes(v.look) || D.photos[v.look] || err(w, 'look must be none, dark or a photo in photos.json'); many(w, v.src); });
  O.rates.forEach(r => { r.year > 0 || err('optimus rate ' + r.id, 'year must be above zero'); many('optimus rate ' + r.id, r.src); }); O.homes_m.n > 0 || err('optimus.homes_m', 'n must be above zero'); src('optimus.homes_m', O.homes_m.src);
  O.steps.forEach((x, i) => { src('optimus step ' + x.title, x.src); if (x.done && i && !O.steps[i - 1].done) err('optimus.steps', 'a finished step comes after an unfinished one'); });
  O.compare.forEach(v => { past('optimus compare ' + v.id, v.as_of); many('optimus compare ' + v.id, v.src); v.rows.some(r => r.who === 'Tesla') || err('optimus compare ' + v.id, 'Tesla is missing'); v.rows.forEach(r => r.n > 0 && r.label || err('optimus compare ' + v.id, `${r.name} needs n and label`)); });
  if (O.future.rows.reduce((t, r) => t + r.m, 0) !== 100) err('optimus.future', 'must add up to 100'); src('optimus.future', O.future.src);
  O.moved.rows.forEach(r => { past('optimus.moved', r.said); oneOf('optimus.moved', r.state, ['missed', 'open']); }); many('optimus.moved', O.moved.src); inOrder('optimus.story', [...O.story].reverse());
  [...O.missed, ...O.story].forEach(x => { past('optimus ' + x.title, x.date); src('optimus ' + x.title, x.src); });
  O.videos.forEach(v => { past('optimus video ' + v.id, v.date); /^[\w-]{11}$/.test(v.youtube || '') || /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(v.post_url || '') || err('optimus video ' + v.id, 'needs a youtube id or an x.com post_url'); });
  const H = D.launch_history, pads = D.launch_sites.map(s => s.id); past('launch_history', H.as_of); src('launch_history', H.src);
  H.rows.forEach((r, i) => { const w = `launch_history.rows[${i}]`; past(w, r[0]); oneOf(w, r[1], ['Falcon 9', 'Falcon Heavy', 'Starship']); oneOf(w, r[2], pads); oneOf(w, r[3], ['success', 'failure', 'partial']); r[4] || err(w, 'mission is empty'); if (i && H.rows[i - 1][0] > r[0]) err(w, 'must be oldest first'); });
  if (String(D.launches.counts.year) !== H.as_of.slice(0, 4)) err('launch_history', 'as_of year and launches.json counts.year must change together');
  const n = H.rows.filter(r => r[0].startsWith(D.launches.counts.year)).length; if (n !== D.launches.counts.total) err('launch_history', `has ${n} launches for ${D.launches.counts.year}, but launches.json counts ${D.launches.counts.total}`);
  D.robotaxi.cities.forEach(c => spot('city ' + c.name, c));
  D.robotaxi_coverage.features.forEach(f => { const p = f.properties, w = 'coverage ' + p.city; D.robotaxi.cities.some(c => c.name === p.city) || err(w, 'no such city in robotaxi.json'); oneOf(w, p.shape, ['outline']); past(w, p.as_of); src(w, p.src); oneOf(w, f.geometry.type, ['Polygon', 'MultiPolygon']); if (!(p.area_sq_mi > 0)) err(w, 'area_sq_mi must be above zero'); });
  uniq('coverage', D.robotaxi_coverage.features.map(f => f.properties.city));
  const G = D.coverage_history.features;
  G.forEach((f, i) => { const p = f.properties, w = `coverage_history ${p.city} ${p.added}`, before = G[i - 1]?.properties; past(w, p.added); oneOf(w, p.date_kind, ['announced', 'recorded']); oneOf(w, f.geometry.type, ['Polygon', 'MultiPolygon']); if (before?.city === p.city && before.added >= p.added) err(w, 'must be oldest first'); });
  D.robotaxi_coverage.features.forEach(({ properties: p }) => { const last = G.findLast(f => f.properties.city === p.city)?.properties; if (last?.area_sq_mi !== p.area_sq_mi) err('coverage_history ' + p.city, 'newest area must match robotaxi_coverage.json, so run tools/update_coverage.py'); });
  const P = D.promises, isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)); past('promises', P.as_of); uniq('promises', P.items.map(p => p.id));
  P.items.forEach(p => {
    const w = 'promise ' + p.id; for (const k of ['company', 'title', 'text', 'target_text']) p[k]?.trim() || err(w, `${k} is empty`);
    if (p.title.length > 60) err(w, 'title is over 60 characters'); if (p.text.length > 110) err(w, 'text is over 110 characters');
    oneOf(w, p.state, ['open', 'on-time', 'late', 'missed']); past(w, p.as_of); /^https:\/\//.test(p.src?.url) && p.src.name || err(w, 'src needs a name and an https url');
    if (p.target && !isDay(p.target)) err(w, `bad target "${p.target}"`); if (p.said_src) { past(w, p.said); /^https:\/\//.test(p.said_src.url) && p.said_src.name || err(w, 'said_src needs a name and an https url'); }
    if (p.state === 'open') return oneOf(w, p.stage, ['planned', 'testing', 'review', 'construction', 'ramping']);
    p.quote && p.said_src && p.target || err(w, 'a settled item needs quote, said_src and target');
    if (p.state === 'missed') { if (p.done) err(w, 'missed items have no done date'); if (p.target > today) err(w, 'the target has not passed yet'); } else { past(w, p.done); if (p.done > p.target !== (p.state === 'late')) err(w, `done ${p.done} and target ${p.target} do not match "${p.state}"`); }
  });
  const M = D.robotaxi_miles, spans = ['minute', 'hour', 'day', 'week', 'month', 'year'], T = D.tesla_cities, S = D.safety_report;
  M.miles > 0 || err('robotaxi_miles', 'miles must be above zero'); src('robotaxi_miles', M.src); past('robotaxi_miles', M.read_at?.slice(0, 10)); M.pace || err('robotaxi_miles', 'needs pace');
  if (M.pace) spans.forEach(u => M.pace[u] >= 0 || err('robotaxi_miles.pace', `${u} is missing`));
  M.tesla_avg?.length || err('robotaxi_miles.tesla_avg', 'needs at least one average'); if (M.tesla_avg?.length && Math.abs(M.pace?.day - M.tesla_avg.at(-1)[1]) > 1) err('robotaxi_miles.pace', 'must be the 7-day average, the last entry of tesla_avg');
  M.history.forEach((h, i) => { if (i && (h[0] <= M.history[i - 1][0] || h[1] < M.history[i - 1][1])) err('robotaxi_miles.history', `entry ${i} goes backwards`); });
  M.tesla_days?.length > 1 || err('robotaxi_miles.tesla_days', 'needs at least two totals'); M.tesla_days?.forEach((h, i, all) => { if (i && (h[0] <= all[i - 1][0] || h[1] < all[i - 1][1])) err('robotaxi_miles.tesla_days', `entry ${i} goes backwards`); });
  D.miles_past.paces.forEach(([d, n, id]) => { past('miles_past.paces', d); src('miles_past.paces ' + d, id); n > 0 || err('miles_past.paces', `${d} needs miles a day`); });
  src('tesla_cities', T.src); past('tesla_cities', T.as_of); T.available.forEach(c => D.robotaxi.cities.some(r => r.name.endsWith(c.name) && r.status !== 'announced') || err('tesla_cities', `${c.name} is available but not running in robotaxi.json`));
  const Z = D.scale; for (const k of ['satellites', 'launches']) { past('scale.' + k, Z[k].as_of); src('scale.' + k, Z[k].src); }
  if (!(Z.satellites.starlink > 0 && Z.satellites.starlink <= Z.satellites.active)) err('scale.satellites', 'starlink must be part of active');
  if (!(Z.launches.spacex > 0 && Z.launches.spacex + Z.launches.china <= Z.launches.world)) err('scale.launches', 'spacex and china must be part of world');
  D.miles_past.readings.forEach(([d, m, id], i, all) => { past('miles_past', d); src('miles_past ' + d, id); if (i && (d <= all[i - 1][0] || m < all[i - 1][1])) err('miles_past', `${d} goes backwards`); });
  src('safety_report', S.src); past('safety_report', S.as_of); if (S.cities.reduce((a, c) => a + c.miles, 0) !== S.total) err('safety_report', 'cities do not add up to total');
  D.updates.forEach((u, i) => { if (u.title.length > 48) err(`updates[${i}]`, 'title is over 48 characters'); if (u.text.length > 90) err(`updates[${i}]`, 'text is over 90 characters'); });
  for (const [k, p] of Object.entries(D.photos)) ['file', 'alt', 'credit', 'license', 'url'].forEach(x => p[x] || err('photo ' + k, `${x} is empty`));
}
if (bad.length) { console.error(bad.join('\n')); console.error(`\n${bad.length} problem(s). Do not publish.`); process.exit(1); }
console.log('All data files are valid.');
