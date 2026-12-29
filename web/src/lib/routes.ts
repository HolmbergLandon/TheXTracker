// A route looks like #starship-b22: a page, then an item on it.
export const GROUPS: Record<string, [string, string, string?][]> = {
  tesla: [['tesla', 'Overview', 'Tesla'], ['robotaxi', 'Robotaxi'], ['optimus', 'Optimus']],
  spacex: [['spacex', 'Overview', 'SpaceX'], ['launches', 'Launches'], ['starship', 'Starship'], ['falcon', 'Falcon'], ['sites', 'Map', 'SpaceX map']],
  xai: [['xai', 'xAI', 'xAI and Terafab']],
  money: [['stocks', 'Stocks'], ['filings', 'Filings']],
  promises: [['promises', 'Promises']], companies: [['companies', 'Companies', 'Other companies']]
};
export const pageName = (id: string) => { const p = Object.values(GROUPS).flat().find(x => x[0] === id); return p ? p[2] || p[1] : id === 'credits' ? 'Credits' : 'Home'; };
export const PAGES = ['home', 'credits', ...Object.values(GROUPS).flat().map(p => p[0])];
// The filters and tabs a visitor sets are kept after a ? in the address, so a copied link opens the page the same way. Only these names, all plain text, are read back.
const LINKED = new Set(['topic', 'scale', 'rocket', 'year', 'yearsas', 'falcons', 'kind', 'company', 'form', 'q', 'promises', 'who', 'cities', 'version', 'rate', 'clip', 'site', 'race', 'versus', 'botrace', 'ahead', 'size', 'lab', 'since']);
export const linked = (hash = location.hash): Record<string, string> => Object.fromEntries([...new URLSearchParams(hash.split('?')[1] || '')].filter(([k]) => LINKED.has(k)));
export function keepInLink(key: string, value: string) {
  if (!LINKED.has(key)) return; const p = new URLSearchParams(linked()); if (value) p.set(key, value); else p.delete(key);
  try { history.replaceState(history.state, '', `${location.hash.split('?')[0] || '#home'}${p.size ? `?${p}` : ''}`); } catch {}
}
// Launches by pad moved from the map to the launch page; old links still find it.
const MOVED: Record<string, string> = { 'sites-months': 'launches-months' };
export const route = (hash = location.hash): [string, string] => { let h = hash.slice(1).split('?')[0]; try { h = decodeURIComponent(h); } catch {} h = h.toLowerCase(); h = MOVED[h] || h; const i = h.indexOf('-'), id = i < 0 ? h : h.slice(0, i); return PAGES.includes(id) ? [id, i < 0 ? '' : h.slice(i + 1)] : ['home', '']; };
export const groupOf = (page: string) => Object.keys(GROUPS).find(g => GROUPS[g].some(p => p[0] === page)) || (page === 'home' ? 'home' : '');
