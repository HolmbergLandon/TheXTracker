// Each history entry keeps its own scroll position and choices, so Back returns to the page exactly as it was left.
import { flushSync } from 'react-dom';
import { still } from './core';
import { linked, route } from './routes';
import { ui } from './store';
import { land } from '../ui/kit';

type Page = { page: string; prep: (page: string, arg: string) => string; draw: (page: string) => void };
let places: Record<string, { y: number; ui: Record<string, any> }> = {}, here: string | null = null, now = '', saving: any, door: HTMLElement | null = null;
try { places = JSON.parse(sessionStorage.getItem('places')!) || {}; } catch {}
export const savePlace = () => { if (here == null) return; places[here] = { y: scrollY, ui: ui.all() }; try { sessionStorage.setItem('places', JSON.stringify(places)); } catch {} };
export const placeKey = () => here;
const marks = (t: Element) => t.matches('.row,.fleet,details');
const setName = (e: Element | null, name: string) => { if (e) (e as HTMLElement).style.viewTransitionName = name; };

export function start({ prep, draw }: Pick<Page, 'prep' | 'draw'>) {
  history.scrollRestoration = 'manual';
  const show = () => {
    const [page, arg] = route(), known = history.state?.k, back = known != null && places[known], same = page === now, first = !now; clearTimeout(saving);
    here = known ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; if (known == null) try { history.replaceState({ k: here }, ''); } catch {}
    const go = () => {
      // A link to another item on the same page keeps what the visitor had open there.
      ui.put(back ? back.ui : same && arg ? { ...ui.all(), ...linked() } : linked()); const sel = prep(page, back ? '' : arg); if (!back) Object.entries(linked()).forEach(([k, v]) => ui.set(k, v)); now = page;
      flushSync(() => draw(page)); if (same) flushSync(ui.tell);
      if (back) scrollTo(0, back.y); else { const t = sel && document.querySelector(sel); if (t) land(t, marks(t)); else scrollTo(0, 0); }
      if (!first) document.getElementById('main')!.focus({ preventScroll: true }); savePlace();
    };
    const from = door?.isConnected ? door.querySelector('.pic') : null; door = null;
    if (first || same || still || document.hidden || !document.startViewTransition) return go();
    // The photo on the door that was pressed grows into the header of the page behind it.
    setName(from, 'hero-shot');
    const move = document.startViewTransition(() => { setName(from, ''); go(); if (from && !back) setName(document.querySelector('.shot'), 'hero-shot'); });
    move.ready.catch(() => {}); move.updateCallbackDone.catch(e => console.error(e)); move.finished.catch(() => {}).then(() => setName(document.querySelector('.shot'), ''));
  };
  addEventListener('hashchange', show); addEventListener('pagehide', savePlace);
  addEventListener('scroll', () => { clearTimeout(saving); saving = setTimeout(savePlace, 80); }, { passive: true });
  // Before a link changes the page, keep the exact place we are leaving. A link to where we already are goes to its target again.
  document.addEventListener('click', e => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (a.matches('.skip')) { e.preventDefault(); const m = document.getElementById('main')!; m.focus(); m.scrollIntoView(); return; }
    savePlace(); if (a.hash === location.hash || (a.hash === '#home' && !location.hash)) { e.preventDefault(); again(prep, draw); } else door = a.matches('.door') ? a : null;
  });
  show();
}
let last: Pick<Page, 'prep' | 'draw'>;
export function again(prep = last.prep, draw = last.draw) {
  const [page, arg] = route(), sel = prep(page, arg); flushSync(() => draw(page)); flushSync(ui.tell); const t = sel && document.querySelector(sel);
  if (t) land(t, marks(t)); else scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
}
export const keep = (p: Pick<Page, 'prep' | 'draw'>) => { last = p; };
