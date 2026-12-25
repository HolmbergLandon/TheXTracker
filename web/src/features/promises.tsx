// Musk's public predictions: a timeline of all of them, and a guessing card for the settled ones.
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { D, STATUS, type Row, day, localDay, monthYear, plural, safe, slug, usDay } from '../lib/core';
import { ui, useSize, useUI } from '../lib/store';
import { Bars, Foot, type Item, More, PageTop, Section, Seg, Status, Tile, TileHead, glide, land, useSeg, type Opt } from '../ui/kit';

export const settled = (): Row[] => D.promises.items.filter((p: Row) => p.state !== 'open'), open = (): Row[] => D.promises.items.filter((p: Row) => p.state === 'open');
export const bySoonest = (a: Row[]) => [...a].sort((x, y) => (x.target || '9') < (y.target || '9') ? -1 : 1);
const Out = ({ s }: { s: Row }) => <a href={safe(s.url)}>{s.name}</a>;
const gap = (a: string, b: string) => { const m = Math.max(1, Math.round((+localDay(b) - +localDay(a)) / 2629800000)); return m < 24 ? plural(m, 'month') : `${(m / 12).toFixed(m < 100 ? 1 : 0).replace('.0', '')} years`; };
export const lateBy = (p: Row) => p.state === 'late' ? `${gap(p.target, p.done)} late` : STATUS[p.state][1];
const now = () => usDay(Date.now());
const daysTo = (d: string) => Math.round((+localDay(d) - +localDay(now())) / 864e5);
const dueIn = (p: Row) => { const n = daysTo(p.target); return n < 0 ? 'Past its target' : n === 0 ? 'Due today' : n < 100 ? `${plural(n, 'day')} left` : `${gap(now(), p.target)} left`; };
const dueNext = () => { const a = bySoonest(open().filter(p => p.target)); return a.filter(p => daysTo(p.target) >= 0).concat(a.filter(p => daysTo(p.target) < 0)); };
const isLate = (p: Row) => daysTo(p.target) < 0;
// One bar per settled prediction, from the day he said it. Grey is the time he gave himself, colour is what came after: the overrun, or nothing when it was on time.
// The labels and marks stand in the order things happened, so an early arrival comes before its target.
function SpanBar({ p }: { p: Row }) {
  const ok = p.state === 'on-time', end = [p.target, p.done, p.state === 'missed' ? D.promises.as_of : null].filter(Boolean).sort().at(-1), at = (d: string) => `${Math.max(2, Math.round((+localDay(d) - +localDay(p.said)) / (+localDay(end) - +localDay(p.said)) * 100))}%`;
  const marks = [[p.said, `Said ${monthYear(p.said)}`], [p.target, `Target ${p.target_text}`], p.done ? [p.done, `Happened ${monthYear(p.done)}`] : ['9', 'Not yet']].sort((x, y) => x[0] < y[0] ? -1 : 1);
  return <><div className={`span ${STATUS[p.state][0]}`} aria-hidden="true"><i style={{ width: at(ok ? p.done : p.target) }} className={ok ? 'late' : ''} />{ok ? null : <i className="late rest" />}</div><p className="ends">{marks.map((m, i) => <span key={i}>{m[1]}</span>)}</p></>;
}
const Quoted = ({ p }: { p: Row }) => p.quote ? <blockquote>“{p.quote}”</blockquote> : null;
// A short form for company pages: no quote, linked to the full entry.
export const promiseShort = (p: Row): Item => ({ when: p.target ? [p.target_text, dueIn(p)] : ['No date', ''], title: <a href={`#promises-${p.id}`}>{p.title}</a>, line: p.text, status: <Status s={p.stage} /> });

function DueCard() {
  const a = dueNext(), p = a[0]; if (!p) return <Tile><TileHead title="Due next" /><p className="empty">No dated promise is open.</p></Tile>;
  const same = a.filter(x => x.target === p.target).length - 1, n = daysTo(p.target);
  return <Tile cls="due"><TileHead title="Due next"><Status s={p.stage} /></TileHead><div className="big"><b>{n < 0 ? 'Past due' : n === 0 ? 'Today' : plural(n, 'day')}</b><span>{p.target_text}</span></div><h4>{p.title}</h4><Quoted p={p} /><p>{p.text}</p><p className="src">{p.company}. {p.said_src ? <>Said {day(p.said)}: <Out s={p.said_src} /></> : <>Source: <Out s={p.src} /></>}</p><More href={`#promises-${a[same ? 1 : 0].id}`}>{same ? `${same} more due the same day` : 'See it in the list'}</More></Tile>;
}

// Guesses stay in this browser. Private windows can refuse storage, so every use is guarded.
let guesses: Record<string, string> = {}; try { guesses = JSON.parse(localStorage.getItem('guesses')!) || {}; } catch {}
const keep = () => { try { localStorage.setItem('guesses', JSON.stringify(guesses)); } catch {} };
let deck: Row[] | null = null, shown: string | undefined;
const GUESS = [['on-time', 'On time'], ['late', 'Late'], ['missed', 'Never']];
export function GuessCard() {
  const all = settled(); deck ??= all.map(p => [Math.random(), p] as [number, Row]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const left = () => deck!.filter(p => !guesses[p.id]), [id, setId] = useState(() => all.find(p => p.id === shown)?.id || left()[0]?.id), [moved, setMoved] = useState(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => { shown = id; if (moved) box.current?.querySelector<HTMLElement>('[data-next],[data-g],[data-again]')?.focus({ preventScroll: true }); }, [id, moved]);
  const go = (n?: Row) => { setId(n?.id); setMoved(m => m + 1); }, done = all.filter(p => guesses[p.id]), right = done.filter(p => guesses[p.id] === p.state).length, score = done.length ? `${right} right out of ${done.length}` : `${all.length} predictions`;
  const p = all.find(x => x.id === id); let body: ReactNode;
  if (!p) body = <div className="tile split guess done"><div><h3>Did it happen?</h3><div className="big"><b>{score}</b><span>You have done all {all.length}</span></div><button type="button" className="btn" data-again onClick={() => { guesses = {}; deck = null; keep(); deck = all.map(q => [Math.random(), q] as [number, Row]).sort((a, b) => a[0] - b[0]).map(x => x[1]); go(deck[0]); }}>Start again</button></div></div>;
  else {
    const g = guesses[p.id];
    body = <div className="tile split guess"><div className="ask"><h3>Did it happen?</h3><div key={p.id} className="deal"><p className="topic">{p.title}</p><blockquote>“{p.quote}”</blockquote></div><p>Elon Musk, {day(p.said)}. Target: <strong>{p.target_text}</strong>.</p><p className="src">{p.company}. <Out s={p.said_src} /></p></div>
      <div className="answer" aria-live="polite">{g ? <><p className="src">{g === p.state ? 'You got it' : `You said ${GUESS.find(x => x[0] === g)![1].toLowerCase()}`}</p><div className={`verdict stamp ${STATUS[p.state][0]}`}>{lateBy(p)}</div><p>{p.text}</p><SpanBar p={p} /><p className="src"><Out s={p.src} />, {day(p.as_of)}</p></> : <><h4>What happened?</h4>{GUESS.map(([v, t]) => <button type="button" className="btn alt" data-g={v} key={v} onClick={() => { guesses[p.id] = v; keep(); setMoved(m => m + 1); }}>{t}</button>)}</>}
        <div className="score"><span>{score}</span>{g ? <button type="button" className="btn" data-next onClick={() => go(left()[0])}>{left().length ? 'Next' : 'See your score'}</button> : left().length > 1 ? <button type="button" className="btn alt" onClick={() => { deck!.push(deck!.splice(deck!.indexOf(p), 1)[0]); go(left()[0]); }}>Skip</button> : null}</div></div></div>;
  }
  return <div id="guess" ref={box}>{body}</div>;
}
export const PromiseDuo = () => <div className="grid duo"><DueCard /><GuessCard /></div>;

/* Timeline. Coming: a strip of dots by date with the same promises listed below it. Past: every settled one on a single set of years. */
// Columns: this year, the next two, then everything later and everything undated. A year with nothing in it is left out.
type Group = { name: string; id: string; list: Row[] };
function promiseGroups(a: Row[]): Group[] {
  const y = +now().slice(0, 4), of = (p: Row) => !p.target ? 'No date' : isLate(p) ? 'Past due' : +p.target.slice(0, 4) <= y ? String(y) : +p.target.slice(0, 4) <= y + 2 ? p.target.slice(0, 4) : 'Later';
  return ['Past due', String(y), String(y + 1), String(y + 2), 'Later', 'No date'].map(name => ({ name, id: 'g-' + slug(name), list: a.filter(p => of(p) === name) })).filter(g => g.list.length);
}
const HIT = 40, STACK = 4;
function Strip({ groups, open: show }: { groups: Group[]; open: (id: string) => void }) {
  const [box, width] = useSize<HTMLDivElement>(), today = now(), y = today.slice(0, 4), weigh = (g: Group) => Math.max(1.5, Math.min(4, g.list.length * .45)), sum = groups.reduce((n, g) => n + weigh(g), 0), t = (d: string) => +localDay(d);
  const cols = groups.map(g => {
    const w = weigh(g) / sum * width, later = g.name === 'Later', year = /^\d/.test(g.name), undated = g.name === 'No date' || g.name === 'Past due';
    const t0 = later ? t(`${+y + 3}-01-01`) : year ? t(g.name === y ? today : `${g.name}-01-01`) : 0, t1 = later ? t(g.list.at(-1)!.target) : year ? t(`${g.name}-12-31`) : 0, lo = HIT / 2 + 2, hi = w - HIT / 2 - 6;
    const place = (d: string) => lo + Math.max(0, Math.min(1, (t(d) - t0) / (t1 - t0 || 1))) * (hi - lo), put: { p: Row; x: number; up: number }[] = [];
    g.list.forEach((p, i) => {
      let x = undated ? Math.min(lo + i * (HIT + 4), hi) : place(p.target), up = 0, tries = 0; const clash = () => put.some(q => q.up === up && Math.abs(q.x - x) < HIT);
      while (clash() && tries++ < 200) if (++up === STACK) { up = 0; x += x - HIT < lo ? HIT : -HIT; }
      put.push({ p, x, up });
    });
    return { g, w, put, undated, ticks: g.name === String(+y + 1) ? ['04-01', '07-01', '10-01'].map(d => place(`${g.name}-${d}`)) : [] };
  });
  const tall = Math.max(...cols.flatMap(c => c.put.map(q => q.up))) + 1;
  return <div id="strip" ref={box}>{width ? <div className="strip" style={{ '--tall': `${tall * HIT}px` } as any}><p className="now" style={{ marginLeft: groups[0].name === 'Past due' ? cols[0].w : 0 }}>Today</p>{cols.map(c => <div key={c.g.id} className={`col${c.undated ? ' undated' : ''}`} style={{ flex: `0 0 ${c.w}px` }}><div className="dots">{c.put.map(q => <button type="button" key={q.p.id} className={STATUS[q.p.stage][0]} data-tip={`${q.p.title}\n${q.p.target_text}`} aria-label={`${q.p.title}, ${q.p.target_text}`} style={{ left: q.x - HIT / 2, bottom: q.up * HIT }} onClick={() => show(q.p.id)} />)}</div><div className="rule">{c.ticks.map(x => <u key={x} style={{ left: x }} />)}</div><p><b>{c.g.name}</b> {c.g.list.length}</p></div>)}</div> : null}</div>;
}
const Said = ({ p }: { p: Row }) => <><Quoted p={p} /><p className="src">{p.said_src ? <>Said {day(p.said)}: <Out s={p.said_src} />. </> : null}{p.said_src?.url === p.src.url ? null : <>Status on {day(p.as_of)}: <Out s={p.src} />.</>}</p></>;
function Fold({ p, cls, children }: { p: Row; cls: string; children: ReactNode }) {
  const [opened, set] = useUI<string[]>('opened', []), on = opened.includes(p.id);
  return <details className={cls} data-id={p.id} open={on} onToggle={e => { const is = e.currentTarget.open; if (is !== on) set((ui.get('opened') || []).filter((i: string) => i !== p.id).concat(is ? p.id : [])); }}>{children}</details>;
}
const ComingRow = ({ p, before }: { p: Row; before?: Row }) => <Fold p={p} cls={`due-row ${STATUS[p.stage][0]}`}><summary><span className={`by${before && before.target_text === p.target_text ? ' again' : ''}`}>{p.target ? <><b>{p.target_text}</b><span className={isLate(p) ? 'bad' : ''}>{dueIn(p)}</span></> : null}</span><span className="name"><b>{p.title}</b><span>{p.text}</span></span><span className="who">{p.company}</span><Status s={p.stage} /></summary><div className="body"><p className="full">{p.text}</p><Said p={p} /></div></Fold>;

function Record({ of }: { of: Row[] }) {
  const end = D.promises.as_of, first = Math.min(...settled().map(p => +p.said.slice(0, 4))), last = +end.slice(0, 4), t0 = +localDay(`${first}-01-01`), t1 = Math.max(...[end, ...settled().map(p => p.target)].map(d => +localDay(d))), x = (d: string) => Math.max(0, Math.min(100, (+localDay(d) - t0) / (t1 - t0) * 100)).toFixed(2) + '%';
  const years: number[] = []; for (let y = first; y <= last; y++) years.push(y); const every = Math.ceil(years.length / 6), lines = years.filter(y => (y - first) % every === 0);
  return <><div className="legend marks"><span><s />Said</span><span><q />Target</span><span><em />Happened</span><span><Status s="on-time" /></span><span><Status s="late" /></span><span><Status s="missed" /></span></div><div className="axis" aria-hidden="true"><div>{lines.map(y => <span key={y} style={{ left: x(`${y}-01-01`) }}>{y}</span>)}</div></div>
    {[...of].sort((p, q) => p.said < q.said ? 1 : -1).map(p => { const ok = p.state === 'on-time', stop = p.done || end; return <Fold key={p.id} p={p} cls={`past-row ${STATUS[p.state][0]}`}><summary><span className="name">{p.title}</span><span className="track" aria-hidden="true">{lines.map(y => <u key={y} style={{ left: x(`${y}-01-01`) }} />)}<i className="given" style={{ left: x(p.said), right: `calc(100% - ${x(ok ? p.done : p.target)})` }} />{ok ? null : <i style={{ left: x(p.target), right: `calc(100% - ${x(stop)})` }} />}<s style={{ left: x(p.said) }} /><q style={{ left: x(p.target) }} />{p.done ? <em style={{ left: x(p.done) }} /> : null}</span><Status s={p.state} word={lateBy(p)} /></summary>
      <div className="body"><p>{p.text}</p><p>{[[p.said, `Said ${day(p.said)}`], [p.target, `target ${p.target_text}`], ...(p.done ? [[p.done, `happened ${day(p.done)}`]] : [])].sort((m, n) => m[0] < n[0] ? -1 : 1).map(m => m[1]).join(', ')}.</p><Said p={p} /></div></Fold>; })}</>;
}
function Timeline({ tab }: { tab: string }) {
  const past = tab === 'past', a = past ? settled() : bySoonest(open()), count = (c: string) => a.filter(p => p.company === c).length, by = [...new Set(a.map(p => p.company))].sort((x, y) => count(y) - count(x)), opts: Opt[] = [['all', 'All', a.length], ...by.map(c => [c, c, count(c)] as Opt)], [who, setWho] = useSeg('who', opts);
  const b = a.filter(p => who === 'all' || p.company === who), groups = past ? [] : promiseGroups(b);
  const show = (id: string) => { ui.set('opened', [...(ui.get('opened') || []).filter((i: string) => i !== id), id]); requestAnimationFrame(() => { const d = document.querySelector(`[data-id="${CSS.escape(id)}"]`)!; land(d); d.querySelector<HTMLElement>('summary')!.focus({ preventScroll: true }); }); };
  return <><div className="filters"><Seg name="Company" opts={opts} value={who} onChange={setWho} /></div><Tile cls="timeline">{past ? <Record of={b} /> : <><Strip groups={groups} open={show} /><nav className="jump" aria-label="Jump to a year">{groups.map(g => <button type="button" key={g.id} onClick={() => { const e = document.getElementById(g.id)!; glide(e); e.querySelector<HTMLElement>('summary')!.focus({ preventScroll: true }); }}>{g.name}<span>{g.list.length}</span></button>)}</nav>{groups.map(g => <section className="span-year" id={g.id} key={g.id}><h3>{g.name}<span>{g.list.length}</span></h3><div className="rail">{g.list.map((p, i) => <ComingRow key={p.id} p={p} before={g.list[i - 1]} />)}</div></section>)}</>}</Tile>
    {past ? <Foot>Newest first. A chosen set, not every prediction, so the counts are not a success rate. “Late” means it happened after the target. “Did not happen” means not by the target and not since, or dropped. Most quotes and dates come from <a href="https://twoweeks.lol">twoweeks.lol</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), shortened.</Foot> : null}</>;
}
export function Promises() {
  const a = settled(), n = (s: string) => a.filter(p => p.state === s).length, o = open(), next = dueNext()[0], by = [...new Set(o.map(p => p.company))].map(c => ({ label: c, n: o.filter(p => p.company === c).length })).sort((x, y) => y.n - x.n);
  const tabs: Opt[] = [['coming', 'Coming', o.length], ['past', 'Past', a.length]], [tab, setTab] = useSeg('promises', tabs);
  return <>
    <PageTop title="Promises" text="What Elon Musk and his companies say is coming, and how past predictions turned out." lead={o.length} label="still open" chart={<Bars rows={by} color="ink" />} pic="catch" cells={[{ label: 'On time', value: n('on-time'), note: `of ${a.length} settled` }, { label: 'Late', value: n('late'), note: `of ${a.length} settled` }, { label: 'Did not happen', value: n('missed'), note: `of ${a.length} settled` }, next && { label: 'Due next', value: isLate(next) ? 'Past due' : plural(daysTo(next.target), 'day'), note: next.title, href: `#promises-${next.id}` }]} />
    <Section title="Timeline" id="promise-list" side={<Seg name="Coming or past" opts={tabs} value={tab} onChange={setTab} />}><Fragment key={tab}><Timeline tab={tab} /></Fragment></Section>
    <Section title="Up now" id="quiz"><PromiseDuo /></Section>
  </>;
}
export function prepPromises(arg: string) {
  if (!ui.get('opened')) ui.set('opened', dueNext().slice(0, 1).map(p => p.id));
  const want = arg && D.promises.items.find((p: Row) => p.id === arg); if (!want) return arg === 'quiz' ? '#quiz' : '';
  ui.set('promises', want.state === 'open' ? 'coming' : 'past'); ui.set('who', 'all'); ui.set('opened', [want.id]); return `[data-id="${CSS.escape(want.id)}"]`;
}
