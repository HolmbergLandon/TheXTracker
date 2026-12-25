// What follows the pointer, handled once for the whole page: tooltips, the light on a tile and the tilt of a door.
import { still } from '../lib/core';
export function followPointer() {
  const tip = document.getElementById('tip')!, fine = matchMedia('(hover:hover) and (pointer:fine)').matches; let lit: HTMLElement | null = null, frame = 0, at: PointerEvent;
  const show = (x: number, y: number, text: string) => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.max(6, Math.min(x + 14, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px'; };
  const hide = () => { if (!tip.hidden) tip.hidden = true; }, rest = () => { lit?.style.removeProperty('--rx'); lit?.style.removeProperty('--ry'); lit?.classList.remove('lit'); lit = null; };
  const light = () => {
    frame = 0; const el = (at.target as Element).closest?.<HTMLElement>('.tile'); if (el !== lit) { rest(); lit = el; el?.classList.add('lit'); } if (!el) return;
    const r = el.getBoundingClientRect(), x = at.clientX - r.left, y = at.clientY - r.top; el.style.setProperty('--mx', `${x}px`); el.style.setProperty('--my', `${y}px`);
    if (el.matches('.door')) { el.style.setProperty('--ry', `${((x / r.width - .5) * 7).toFixed(2)}deg`); el.style.setProperty('--rx', `${((.5 - y / r.height) * 7).toFixed(2)}deg`); }
  };
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; const t = (e.target as Element).closest?.<HTMLElement>('[data-tip]'); if (t) show(e.clientX, e.clientY, t.dataset.tip!); else hide();
    if (fine && !still) { at = e; frame ||= requestAnimationFrame(light); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { hide(); rest(); }); addEventListener('scroll', hide, { passive: true }); addEventListener('hashchange', hide);
  document.addEventListener('focusin', e => { const t = (e.target as Element).closest?.<HTMLElement>('[data-tip]'); if (t?.matches(':focus-visible')) { const r = t.getBoundingClientRect(); show(r.left, r.top + 6, t.dataset.tip!); } });
  document.addEventListener('focusout', hide);
}
