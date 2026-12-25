// A route looks like #starship-b22: a page, then an item on it.
export const GROUPS: Record<string, [string, string, string?][]> = {
  tesla: [['tesla', 'Overview', 'Tesla'], ['robotaxi', 'Robotaxi'], ['optimus', 'Optimus']],
  spacex: [['spacex', 'Overview', 'SpaceX'], ['launches', 'Launches'], ['starship', 'Starship'], ['falcon', 'Falcon'], ['sites', 'Map', 'SpaceX map']],
  xai: [['xai', 'xAI', 'xAI and Terafab']],
  money: [['stocks', 'Stocks'], ['filings', 'Filings']],
  promises: [['promises', 'Promises']], companies: [['companies', 'Companies']]
};
export const pageName = (id: string) => { const p = Object.values(GROUPS).flat().find(x => x[0] === id); return p ? p[2] || p[1] : id === 'credits' ? 'Credits' : 'Home'; };
export const PAGES = ['home', 'credits', ...Object.values(GROUPS).flat().map(p => p[0])];
export const route = (hash = location.hash): [string, string] => { let h = hash.slice(1); try { h = decodeURIComponent(h); } catch {} h = h.toLowerCase(); const i = h.indexOf('-'), id = i < 0 ? h : h.slice(0, i); return PAGES.includes(id) ? [id, i < 0 ? '' : h.slice(i + 1)] : ['home', '']; };
export const groupOf = (page: string) => Object.keys(GROUPS).find(g => GROUPS[g].some(p => p[0] === page)) || (page === 'home' ? 'home' : '');
