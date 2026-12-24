'use strict';
// Routes and the two navigation rows. Loaded right after the header, so the page below never moves.
/* A route looks like #starship-b22: a page, then an item on it. */
const GROUPS = {
  tesla: [['tesla', 'Overview', 'Tesla'], ['robotaxi', 'Robotaxi'], ['optimus', 'Optimus']],
  spacex: [['spacex', 'Overview', 'SpaceX'], ['launches', 'Launches'], ['starship', 'Starship'], ['falcon', 'Falcon'], ['sites', 'Map', 'SpaceX map']],
  xai: [['xai', 'xAI', 'xAI and Terafab']],
  money: [['stocks', 'Stocks'], ['filings', 'Filings']],
  promises: [['promises', 'Promises']], companies: [['companies', 'Companies']]
};
const pageName = id => { const p = Object.values(GROUPS).flat().find(x => x[0] === id); return p ? p[2] || p[1] : id === 'credits' ? 'Credits' : 'Home'; };
const PAGES = ['home', 'credits', ...Object.values(GROUPS).flat().map(p => p[0])];
const route = () => { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch {} h = h.toLowerCase(); const i = h.indexOf('-'), id = i < 0 ? h : h.slice(0, i); return PAGES.includes(id) ? [id, i < 0 ? '' : h.slice(i + 1)] : ['home', '']; };

function drawNav() {
  const [v] = route(), group = Object.keys(GROUPS).find(g => GROUPS[g].some(p => p[0] === v)) || (v === 'home' ? 'home' : ''), list = GROUPS[group] || [], bar = document.getElementById('pages');
  document.querySelectorAll('[data-group]').forEach(a => a.dataset.group === group ? a.setAttribute('aria-current', list.length > 1 && v !== a.hash.slice(1) ? 'true' : 'page') : a.removeAttribute('aria-current'));
  // Pages the phone bar has no place for are under Menu.
  const menuButton = document.getElementById('open-menu'); if (menuButton) ['home', 'tesla', 'spacex', 'money'].includes(group) ? menuButton.removeAttribute('aria-current') : menuButton.setAttribute('aria-current', 'true');
  bar.hidden = list.length < 2;
  bar.innerHTML = list.length < 2 ? '' : `<div class="wrap">${list.map(([id, name]) => `<a href="#${id}" ${id === v ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</div>`;
  document.title = v === 'home' ? 'TheXTracker' : `${pageName(v)} | TheXTracker`;
}
drawNav();
