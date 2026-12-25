// What the robotaxi list and its map both need to know about a city's areas.
import { D, type Row, day, num } from '../lib/core';
import { css } from '../lib/store';
// The build shortens #FFFFFF to #fff, so both forms have to work.
const channels = (c: string) => { const h = c.length === 4 ? c.replace(/[^#]/g, '$&$&') : c; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
export const mix = (a: string, b: string, t: number) => { const x = channels(a), y = channels(b); return '#' + x.map((n, i) => Math.round(n * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join(''); };
export const watched = (c: string) => D.robotaxi.cities.find((x: Row) => x.name === c)?.status === 'safety-driver';
export const shade = (i: number, n: number, w: boolean) => w ? css('--mute') : mix(css('--age-old'), css('--age-new'), n > 1 ? i / (n - 1) : .55);
export const growthOf = (city: string): Row[] => D.coverage_history.features.filter((f: Row) => f.properties.city === city);
export const addedOn = (p: Row) => `${p.date_kind === 'announced' ? 'Added' : 'First seen'} ${day(p.added)}`;
export const sqmi = (n: number) => num(Math.round(n)) + '\u00a0sq\u00a0mi';
