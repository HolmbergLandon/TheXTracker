// What the visitor chose on this page (filters, chart tabs, open lists). One of these is kept per history entry, so Back brings it all back.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { num, milesNow } from './core';

function makeStore<T>(value: T) {
  const all = new Set<() => void>();
  return { get: () => value, set: (v: T) => { if (v === value) return; value = v; all.forEach(f => f()); }, on: (f: () => void) => { all.add(f); return () => { all.delete(f); }; } };
}
let UI: Record<string, any> = {};
const heard = new Set<() => void>();
export const ui = {
  all: () => UI,
  get: (k: string) => UI[k],
  put: (v: Record<string, any>) => { UI = v; },
  tell: () => heard.forEach(f => f()),
  set: (k: string, v: any) => { if (UI[k] === v) return; UI[k] = v; heard.forEach(f => f()); }
};
const onUI = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
export function useUI<T = any>(key: string, first?: T): [T, (v: T) => void] {
  const v = useSyncExternalStore(onUI, () => UI[key]);
  return [v === undefined ? first as T : v, useCallback((n: T) => ui.set(key, n), [key])];
}

/* Theme: light first, the choice stays in this browser */
const theme = makeStore(document.documentElement.dataset.theme || 'light');
export const useTheme = () => useSyncExternalStore(theme.on, theme.get);
export const css = (name: string, el: Element = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();
export function setTheme(t: string) {
  document.documentElement.dataset.theme = t; document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = css('--ground');
  try { localStorage.setItem('theme', t); } catch {} theme.set(t);
}

/* Time. Every component that asks for the same beat shares one timer. */
const beats = new Map<number, { on: Set<() => void>; id: any; now: number }>();
export function useNow(ms: number) {
  const on = useCallback((f: () => void) => {
    let b = beats.get(ms); if (!b) { b = { on: new Set(), id: 0, now: Date.now() }; beats.set(ms, b); }
    b.on.add(f); if (b.on.size === 1) b.id = setInterval(() => { b!.now = Date.now(); b!.on.forEach(g => g()); }, ms);
    return () => { b!.on.delete(f); if (!b!.on.size) { clearInterval(b!.id); beats.delete(ms); } };
  }, [ms]);
  return useSyncExternalStore(on, () => beats.get(ms)?.now ?? 0) || Date.now();
}
export const useMiles = () => { useNow(200); return milesNow(); };
export const useMilesText = () => num(useMiles());

/* Sizes and sight */
export function useSize<T extends Element>(): [React.RefObject<T | null>, number, number] {
  const ref = useRef<T>(null), [s, set] = useState([0, 0]);
  useLayoutEffect(() => {
    const e = ref.current!, read = () => { const w = e.clientWidth, h = e.clientHeight; set(o => o[0] === w && o[1] === h ? o : [w, h]); };
    read(); const o = new ResizeObserver(read); o.observe(e); return () => o.disconnect();
  }, []);
  return [ref, s[0], s[1]];
}
export function useSeen<T extends Element>(threshold = .2, margin = '0px'): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null), [seen, set] = useState(false);
  useEffect(() => { if (seen || !ref.current) return; const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) set(true); }, { threshold, rootMargin: margin }); o.observe(ref.current); return () => o.disconnect(); }, [seen]);
  return [ref, seen];
}
// True while the element is on screen, for scenes that should rest when nobody sees them.
export function useOnScreen<T extends Element>(margin = '80px'): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null), [on, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(es => set(es.at(-1)!.isIntersecting), { rootMargin: margin }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return [ref, on];
}
export function useMedia(q: string) {
  return useSyncExternalStore(f => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(q).matches);
}
// Runs 0 to 1 over `ms`, again whenever `key` changes, once `go` is true.
export function useRun(key: any, go = true, ms = 700, still = false) {
  const [t, set] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) return set(1); if (!go) return set(0); let id = 0; const t0 = performance.now();
    const step = (now: number) => { const k = Math.min(1, Math.max(0, (now - t0) / ms)); set(k); if (k < 1) id = requestAnimationFrame(step); };
    set(0); id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [key, go, ms, still]);
  return t;
}
// The best 3D this browser can draw: none, light (phones, few cores) or full.
export const power = (() => {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return 'none';
  try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return 'none'; g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { return 'none'; }
  return innerWidth < 760 || (navigator.hardwareConcurrency || 8) < 4 ? 'light' : 'full';
})();
