// The parts every page is built from.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { D, IMG, STATUS, type Row, localDay, nearDay, num, part, safe, shortDay, still, tone } from '../lib/core';
import { ui, useSeen, useUI } from '../lib/store';

type Kids = { children?: ReactNode };

/* Sources and photos */
export const Cite = ({ id, asOf }: { id: string; asOf?: string }) => { const s = D.sources[id]; return <span className="src">{s ? <a href={safe(s.url)}>{s.name}</a> : 'Source missing'}{asOf ? `, ${nearDay(asOf)}` : ''}</span>; };
export const list = (a: ReactNode[], sep = ', ') => a.map((x, i) => <Fragment key={i}>{i ? sep : ''}{x}</Fragment>);
// One source line for a whole tile: every source once per date.
export const From = ({ of }: { of: (Row | null | undefined)[] }) => {
  const seen = [...new Map(of.filter(m => m && D.sources[m.src]).map(m => [m!.src + m!.as_of, m!])).values()];
  return <>Source{seen.length > 1 ? 's' : ''}: {list(seen.map(m => <Cite id={m.src} asOf={m.as_of} />), '; ')}.</>;
};
export const namesOf = (ids: string[]) => [...new Map(ids.filter(id => D.sources[id]).reverse().map(id => [D.sources[id].name, D.sources[id].url])).entries()].reverse() as [string, string][];
export const Srcs = ({ ids }: { ids: string[] }) => <>{list(namesOf(ids).map(([name, url]) => <a href={safe(url)}>{name}</a>))}</>;
export const Photo = ({ k, eager, alt, className = '', ...rest }: { k: string; eager?: boolean; alt?: string; className?: string } & Record<string, any>) => IMG[k] ? <img className={`p-${k} ${className}`} src={IMG[k].file} width={+IMG[k].w} height={+IMG[k].h} alt={alt ?? IMG[k].alt} {...(eager ? { fetchPriority: 'high' } : { loading: 'lazy' })} {...rest} /> : null;
export const Credit = ({ k }: { k: string }) => IMG[k] ? <>{IMG[k].alt}. Photo: <a href={safe(IMG[k].url)}>{IMG[k].credit}</a>, {IMG[k].license}</> : null;
export const Arrow = () => <svg className="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>;
export const Status = ({ s, word, short }: { s: string; word?: string; short?: boolean }) => { const [t, text] = STATUS[s] || ['soft', s], w = word || text, cut = short && w.endsWith(' in flight'); return <span className={`status ${t}`}>{cut ? <>{w.slice(0, -10)}<em> in flight</em></> : w}</span>; };

/* Numbers */
// A figure that counts up the first time it is seen. Anything that is not a plain figure is shown as it is.
export function Figure({ children }: Kids) {
  const text = typeof children === 'number' ? String(children) : children, m = typeof text === 'string' ? text.match(/^([$~+−]?)(\d[\d,]*)(\.\d+)?(?![\d:])/) : null;
  const goal = m ? +(m[2].replace(/,/g, '') + (m[3] || '')) : 0, [ref, seen] = useSeen<HTMLSpanElement>(0), run = !!m && goal >= 10 && !still, last = useRef(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!run || !el || !seen) return; let id = 0; const dec = m![3] ? m![3].length - 1 : 0, rest = (text as string).slice(m![0].length), t0 = performance.now(), from = last.current;
    const go = (now: number) => { const t = Math.max(0, Math.min(1, (now - t0) / 900)), k = 1 - (1 - t) ** 4; last.current = from + (goal - from) * k; el.textContent = t < 1 ? m![1] + last.current.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + rest : text as string; if (t < 1) id = requestAnimationFrame(go); };
    go(t0); id = requestAnimationFrame(go); return () => { cancelAnimationFrame(id); el.textContent = text as string; last.current = goal; };
  }, [text, seen, run]);
  return run ? <span ref={ref}>{text}</span> : <>{children}</>;
}
// A counter whose digits roll, like the one in a car.
export function Odometer({ value }: { value: number }) {
  const s = num(value);
  if (still) return <>{s}</>;
  return <span className="odo"><span className="vh">{s}</span><span aria-hidden="true">{[...s].map((c, i) => { const at = s.length - i; return /\d/.test(c) ? <span className={`reel${at < 4 ? '' : ' snug'}`} key={at}><b className="size">{c}</b><Reel n={+c} fast={at < 3} /></span> : <span key={at}>{c}</span>; })}</span></span>;
}
function Reel({ n, fast }: { n: number; fast: boolean }) {
  // The reel only ever turns forward: past 9 it goes on to a second set of digits, then slips back unseen.
  const [at, set] = useState(n), was = useRef(n), [jump, setJump] = useState(false);
  useEffect(() => {
    if (n === was.current) return; const up = n > was.current ? n : n + 10; was.current = n; setJump(false); set(up);
    if (up > 9) { const id = setTimeout(() => { setJump(true); set(n); }, fast ? 190 : 480); return () => clearTimeout(id); }
  }, [n]);
  return <span className="digits" style={{ transform: `translateY(${-at * 5}%)`, transition: jump ? 'none' : `transform ${fast ? .18 : .45}s ${fast ? 'linear' : 'cubic-bezier(.3,.9,.3,1)'}` }}>{[...Array(20)].map((_, i) => <span key={i}>{i % 10}</span>)}</span>;
}

/* Page header: a night scene edge to edge. The photo sits on the right and melts into black on the left and at the bottom,
   so every photo, whatever its colours, belongs to the same page. It is always dark, in both themes. Without a photo it is a plain row. */
export type Cell = { label: ReactNode; value: ReactNode; note?: ReactNode; href?: string; long?: boolean };
type Top = { title: string; text?: ReactNode; lead?: ReactNode; label?: ReactNode; button?: ReactNode; pic?: string; art?: ReactNode; cap?: ReactNode; cells?: (Cell | null | false | undefined)[]; leadRow?: ReactNode; chart?: ReactNode; src?: ReactNode; cls?: string };
export function PageTop({ title, text, lead, label, button, pic, art, cap, cells = [], leadRow, chart, src, cls = '' }: Top) {
  const say = <div className="say"><div><h1><Words>{title}</Words></h1>{text ? <p className="sub">{text}</p> : null}</div>{lead != null || leadRow || button ? <div className="lead">{lead != null ? <><b><Figure>{lead}</Figure></b><span>{label}</span></> : leadRow}{button}</div> : null}{chart}</div>;
  if (!art && !pic) return <section className="wrap top plain">{say}{cells.length ? <Stats cells={cells} src={src} /> : null}</section>;
  return <section className={`night top ${cls}`} data-theme="dark"><figure className="shot">{art || <Photo k={pic!} eager />}</figure><div className="wrap">{say}{cells.length ? <Stats cells={cells} src={src} /> : null}<p className="cap">{cap || <Credit k={pic!} />}</p></div></section>;
}
// A headline that rises word by word.
export const Words = ({ children }: { children: string }) => still ? <>{children}</> : <span className="words">{children.split(' ').map((w, i) => <Fragment key={i}>{i ? ' ' : ''}<span className="word"><span style={{ animationDelay: `${.05 + i * .045}s` }}>{w}</span></span></Fragment>)}</span>;
export const Button = ({ href, children, ...rest }: { href: string } & Kids & Record<string, any>) => <a className="btn" href={href} {...rest}>{children}</a>;

/* Two small charts for a page header: columns over time and bars by name */
export function Columns({ rows, name }: { rows: { label: string; n: number; text: string }[]; name: string }) {
  const m = Math.max(...rows.map(r => r.n || 0));
  return <div className="cols" role="img" aria-label={`${name}: ${rows.map(r => `${r.label} ${r.text}`).join(', ')}`}>{rows.map((r, i) => <div key={i}><b>{r.text}</b><i className="grow-up" style={{ height: (r.n || 0) / m * 84, animationDelay: `${.25 + i * .06}s` }} /><span>{r.label}</span></div>)}</div>;
}
export const Bar = ({ label, share, color, children }: { label: ReactNode; share: number; color: string } & Kids) => { const [ref, seen] = useSeen<HTMLDivElement>(0); return <div className="bar" ref={ref}><span>{label}</span><i><s className="slide" style={{ width: `${(seen || still ? share : 0) * 100}%`, background: tone(color) }} /></i><b>{children}</b></div>; };
export const Bars = ({ rows, color }: { rows: { label: string; n: number }[]; color: string }) => { const m = Math.max(...rows.map(r => r.n)); return <div className="match">{rows.map(r => <Bar key={r.label} label={r.label} share={r.n / m} color={color}>{num(r.n)}</Bar>)}</div>; };

/* Stat row: 3 to 6 cells, with one source line for them all. A cell with a link shows an arrow. */
export function Stats({ cells, src }: { cells: (Cell | null | false | undefined)[]; src?: ReactNode }) {
  const a = cells.filter(Boolean) as Cell[];
  return <div className={`tile stats n${a.length}`}>{a.map((c, i) => { const body = <><span className="label">{c.label}{c.href ? <Arrow /> : null}</span><b className={c.long ? 'long' : ''}><Figure>{c.value}</Figure></b><small>{c.note}</small></>; return c.href ? <a className="stat" href={c.href} key={i}>{body}</a> : <div className="stat" key={i}>{body}</div>; })}{src ? <p className="from">{src}</p> : null}</div>;
}
export const Facts = ({ of }: { of: Row[] }) => <Stats cells={of.map(m => ({ label: m.label, value: m.display, note: m.note }))} src={<From of={of} />} />;

/* Sections and tiles */
export function Section({ title, note, side, id, children }: { title: ReactNode; note?: ReactNode; side?: ReactNode; id?: string } & Kids) {
  const [ref, seen] = useSeen<HTMLElement>(0, '0px 0px -8% 0px');
  return <section className={`wrap block rise${seen || still ? ' seen' : ''}`} id={id} ref={ref}><div className="head"><div><h2>{title}</h2>{note ? <p>{note}</p> : null}</div>{side ? <div className="side">{side}</div> : null}</div>{children}</section>;
}
export const Tile = ({ cls = '', children, ...rest }: { cls?: string } & Kids & Record<string, any>) => <div className={`tile ${cls}`} {...rest}>{children}</div>;
export const TileHead = ({ title, children }: { title: ReactNode } & Kids) => <div className="tile-head"><h3>{title}</h3>{children}</div>;
export const More = ({ href, children }: { href: string } & Kids) => <a className="more" href={href}>{children}<Arrow /></a>;
export const Foot = ({ children, cls = '' }: Kids & { cls?: string }) => <p className={`note ${cls}`}>{children}</p>;

/* List row, the only dated pattern on the site.
   {iso} or {when:[big, small]}, or neither when the heading above already gives the day; title, line, meta, status, id */
export type Item = { iso?: string | null; when?: [string, string?] | null; title: ReactNode; line?: ReactNode; meta?: ReactNode; status?: ReactNode; id?: string };
const DateCell = ({ r }: { r: Item }) => r.when ? <div className="when"><b>{r.when[0]}</b>{r.when[1] ? <span>{r.when[1]}</span> : null}</div>
  : <time className="when" dateTime={r.iso!}><b>{shortDay(r.iso!)}</b><span>{r.iso!.slice(0, 4) === D.meta.updated.slice(0, 4) || r.iso! > D.meta.updated ? part(r.iso!, { weekday: 'short' }) : r.iso!.slice(0, 4)}</span></time>;
export const Rows = ({ of, empty = 'Nothing listed right now.' }: { of: Item[]; empty?: string }) => of.length ? <ul className="rows">{of.map((r, i) => <li key={r.id || i} className={`row${r.iso || r.when ? '' : ' undated'}`} data-id={r.id}>{r.iso || r.when ? <DateCell r={r} /> : null}<div className="what"><div className="t">{r.title}</div>{r.line ? <p>{r.line}</p> : null}</div><div className="meta">{r.meta}</div><div className="end">{r.status}</div></li>)}</ul> : <p className="empty">{empty}</p>;
export const Grouped = ({ of, name, shape = r => r }: { of: Item[]; name: (r: Item) => string; shape?: (r: Item, g: string) => Item }) => <>{[...new Set(of.map(name))].map(g => <Fragment key={g}><h3 className="group">{g}</h3><Rows of={of.filter(r => name(r) === g).map(r => shape(r, g))} /></Fragment>)}</>;
// The first few of a list, then a button for the rest. `keep` remembers the choice.
export function useFirst<T>(all: T[], n: number, keep: string): [T[], ReactNode] {
  const [open, set] = useUI<boolean>(keep, false), box = useRef<HTMLButtonElement>(null);
  const show = () => { const root = box.current!.parentElement!; set(true); requestAnimationFrame(() => { const e = root.querySelectorAll<HTMLElement>('.row,.fleet:not(.head)')[n]; const f = e?.querySelector<HTMLElement>('.t a') || e; if (f) { if (!f.matches('a,button')) f.tabIndex = -1; f.focus({ preventScroll: true }); } }); };
  return [open ? all : all.slice(0, n), all.length > n && !open ? <button ref={box} type="button" className="btn alt all" onClick={show}>Show all {all.length}</button> : null];
}

/* Table: the first column is the title, `st` marks the status column. On phones each row becomes a title, its status, then label and value pairs. */
export const Table = ({ heads, rows, st = -1, cls = '' }: { heads: string[]; rows: ReactNode[][]; st?: number; cls?: string }) => <table className={cls}><thead><tr>{heads.map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, i) => <td key={i} className={i ? i === st ? 'st' : c ? '' : 'none' : 'name'} data-l={heads[i]}>{i && i !== st ? <span>{c}</span> : c}</td>)}</tr>)}</tbody></table>;

/* Photo card, progress steps and directory tile */
const STEPS = ['planned', 'testing', 'ramping', 'live'];
export const Steps = ({ at, total = 4, label }: { at: number; total?: number; label?: string }) => <div className="steps" role="img" aria-label={label || `Step ${at + 1} of ${total}`}>{[...Array(total)].map((_, i) => <i key={i} className={i <= at ? 'on' : ''} style={{ animationDelay: `${i * .12}s` }} />)}</div>;
export const Card = (c: { title: ReactNode; line: ReactNode; href?: string; pic?: string; steps?: ReactNode; status?: ReactNode; src?: ReactNode }) => <article className="tile card">{c.pic ? <div className="pic"><Photo k={c.pic} /></div> : null}<div className="body"><h3>{c.href ? <a href={c.href}>{c.title}</a> : c.title}</h3><p>{c.line}</p><div className="base">{c.steps}<div className="pair">{c.status}{c.src}</div>{c.pic ? <p className="src">File photo: <Credit k={c.pic} /></p> : null}</div></div></article>;
// Photos show only when every card has one and none of them is already on the page.
export function Rollouts({ of, used = [] }: { of: Row[]; used?: string[] }) {
  const pics = of.every(r => IMG[r.photo] && !used.includes(r.photo));
  return <div className={`cards c${of.length % 3 ? 4 : 3}`}>{of.map(r => { const at = Math.max(0, STEPS.indexOf(r.status)); return <Card key={r.name} title={r.name} line={r.text} href={r.name === 'Cybercab' ? '#robotaxi' : r.name === 'Optimus' ? '#optimus' : r.name.startsWith('Starship') ? '#starship' : ''} pic={pics ? r.photo : undefined} steps={<Steps at={at} label={`${STATUS[r.status][1]}, step ${at + 1} of 4`} />} status={<Status s={r.status} />} src={<Cite id={r.src} asOf={r.as_of} />} />; })}</div>;
}
export type DoorOf = { href: string; name: string; pic: string; stage?: boolean; fact: ReactNode };
export const Door = ({ of: d, cls = '' }: { of: DoorOf; cls?: string }) => <a className={`tile door ${cls}`} href={d.href}><div className={`pic${d.stage ? ' stage' : ''}`}><Photo k={d.pic} alt="" aria-hidden="true" /></div><div className="body"><h3>{d.name}</h3><Arrow /><p>{d.fact}</p></div></a>;

/* Filter: one segmented control for the whole site, with a thumb that glides to the choice. */
export type Opt = [string, string, number?];
export function Seg({ name, opts, value, onChange }: { name: string; opts: Opt[]; value: string; onChange: (v: string) => void }) {
  const box = useRef<HTMLDivElement>(null), thumb = useRef<HTMLElement>(null), set = useRef(false);
  useLayoutEffect(() => {
    const place = (glide: boolean) => { const b = box.current?.querySelector<HTMLElement>('[aria-pressed=true]'), t = thumb.current; if (!b || !t) return; t.style.transition = glide ? '' : 'none'; t.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; t.style.width = b.offsetWidth + 'px'; t.style.height = b.offsetHeight + 'px'; };
    place(set.current); set.current = true; let first = true; const o = new ResizeObserver(() => { if (!first) place(false); first = false; }); o.observe(box.current!); return () => o.disconnect();
  }, [value, opts.length]);
  return <div className="seg" role="group" aria-label={name} ref={box}><i className="thumb" aria-hidden="true" ref={thumb} />{opts.map(([v, t, n]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}{n != null ? <span>{n}</span> : null}</button>)}</div>;
}
// The choice lives with the page's history entry. A kept choice that is no longer on offer falls back to the first.
export function useSeg(key: string, opts: Opt[], first = opts[0]?.[0]): [string, (v: string) => void] { const [v, set] = useUI<string>(key, first); return [opts.some(o => o[0] === v) ? v : first, set]; }

/* Bring one item into view and mark it */
export function land(el: Element | null | undefined, mark = true) {
  if (!el) return false;
  if (mark) { document.querySelectorAll('.hit').forEach(x => x.classList.remove('hit')); el.classList.add('hit'); }
  const h = (el as HTMLElement).offsetHeight; el.scrollIntoView({ block: h > innerHeight * .7 ? 'start' : 'center' }); return true;
}
export const glide = (el: Element | null | undefined, block: ScrollLogicalPosition = 'start') => el?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block });
export const daysBetween = (a: string, b: string) => Math.round((+localDay(b) - +localDay(a)) / 864e5);
export { ui };
