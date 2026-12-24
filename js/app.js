'use strict';
// Loading, routes, history, theme and the clock.
/* Routes look like #starship-b22: a page, then an item on it. Each history entry keeps its own scroll position and choices. */
history.scrollRestoration = 'manual';
let places = {}, here = null, shownNext, currentView, goingTo;
try { places = JSON.parse(sessionStorage.getItem('places')) || {}; } catch {}
const savePlace = () => { if (here == null) return; places[here] = { y: scrollY, ui: UI }; try { sessionStorage.setItem('places', JSON.stringify(places)); } catch {} };
let saving; addEventListener('scroll', () => { clearTimeout(saving); saving = setTimeout(savePlace, 80); }, { passive: true });
addEventListener('pagehide', savePlace);
function render(v, arg) {
  leaving.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } }); onTheme.length = 0;
  chartSize.disconnect(); segSize.disconnect(); hideTip(); currentView = v;
  main.innerHTML = VIEWS[v](); document.body.classList.add('ready'); document.body.classList.toggle('home', v === 'home');
  wireCharts(); const target = WIRE[v]?.(arg); shownNext = nextLaunch()?.id; tick(); return target;
}
const marks = t => t.matches('.row,.fleet,details');
let first = true;
function show() {
  const [v, arg] = route(), known = history.state?.k, back = known != null && places[known];
  clearTimeout(saving); if (here != null && here !== known) { /* the scroll handler has already kept the old place */ }
  here = known ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  if (known == null) try { history.replaceState({ k: here }, ''); } catch {}
  // A link to another item on the same page keeps what the visitor had open there.
  UI = back ? back.ui : v === currentView && arg ? { ...UI } : {};
  drawNav(); const target = render(v, back ? '' : arg);
  if (back) scrollTo(0, back.y); else if (target) land(target, marks(target)); else scrollTo(0, 0);
  if (!first) main.focus({ preventScroll: true }); first = false;
  countUp(v); savePlace();
}
// Before a link changes the page, keep the exact place we are leaving. A link to where we already are goes to its target again.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  savePlace(); if (a.hash === location.hash && !a.matches('.skip')) { e.preventDefault(); goAgain(); }
});
function goAgain() { const t = render(...route()); t ? land(t, marks(t)) : scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); }
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); main.scrollIntoView(); });

/* Theme: light first, the choice stays in this browser */
const themeButton = document.getElementById('theme');
function setTheme(t, keepIt) {
  document.documentElement.dataset.theme = t; themeButton.setAttribute('aria-label', `Switch to the ${t === 'dark' ? 'light' : 'dark'} theme`);
  document.querySelector('meta[name=theme-color]').content = css('--ground');
  if (keepIt) { try { localStorage.setItem('theme', t); } catch {} onTheme.forEach(f => f()); }
}
setTheme(document.documentElement.dataset.theme);
themeButton.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));

/* Once a second: countdowns. When the next launch has passed, draw the page again but keep the visitor's place and focus. */
const nameOf = e => main.contains(e) && e !== main ? [e.id, e.getAttribute('href'), JSON.stringify(e.dataset), e.closest('[data-seg]')?.dataset.seg, e.closest('[data-id]')?.dataset.id, e.textContent.trim().slice(0, 60)].join('|') : '';
function tick() {
  const n = nextLaunch();
  if (n?.id !== shownNext && main.querySelector('[data-left],[data-clock]')) { const y = scrollY, focused = nameOf(document.activeElement); render(currentView, ''); scrollTo(0, y); if (focused) ([...main.querySelectorAll('a,button,input,summary,svg[tabindex]')].find(e => nameOf(e) === focused) || main).focus({ preventScroll: true }); return; }
  if (!n) return;
  main.querySelectorAll('[data-left]').forEach(e => { e.textContent = left(n); });
  main.querySelectorAll('[data-clock]').forEach(e => { e.innerHTML = clockHtml(n); });
}

const FILES = ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies', 'starship_fleet', 'falcon_fleet', 'launch_sites', 'spacex_sites', 'launch_history', 'launch_years', 'robotaxi_coverage', 'coverage_history', 'robotaxi_miles', 'miles_past', 'scale', 'xai', 'ai_rank', 'optimus', 'safety_report', 'tesla_cities', 'promises'];
const get = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); return r.json(); };
Promise.all([get('img/photos.json').then(p => Object.assign(IMG, p)), get('img/home.json').then(p => Object.assign(HOME, p)), ...FILES.map(async f => { D[f] = await get(`data/${f}.json`); })]).then(() => {
  document.getElementById('stamp').textContent = `Data last updated ${new Date(D.meta.updated).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}.`;
  addEventListener('hashchange', show); show();
  setInterval(tick, 1000);
  setInterval(() => { const m = num(milesNow()); main.querySelectorAll('[data-miles]').forEach(e => { e.textContent = m; }); }, 200);
}).catch(e => { console.error(e); document.body.classList.add('ready'); main.innerHTML = '<p class="wrap loading">The data could not be loaded. Reload the page to try again.</p>'; });
