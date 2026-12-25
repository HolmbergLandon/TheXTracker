// The files of the base map (Natural Earth, public domain), fetched once.
let files: Promise<any[]> | null = null;
export const loadBase = () => files ??= Promise.all(['land', 'lakes', 'urban', 'states', 'roads', 'places', 'world'].map(f => fetch(`map/${f}.json`).then(r => r.json())));
