// One component per page.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { D, HOME, IMG, type Row, coverage, day, fmt1, fmtK, lastOf, milesNow, num, pace, part, qName, shortDay, slug, still, today, tone, usd, usDay, localDay, fmtK as K } from './lib/core';
import { power, ui, useMedia, useTheme, useUI } from './lib/store';
import { pageName } from './lib/routes';
import { Chart, type View } from './ui/Chart';
import { Arrow, Bar, Bars, Button, Card, type Cell, Cite, Columns, Credit, Door, type DoorOf, Facts, Foot, From, Grouped, type Item, More, Odometer, PageTop, Photo, Rollouts, Rows, Section, Seg, Srcs, Stats, Status, Table, Tile, TileHead, useFirst, useSeg, type Opt } from './ui/kit';
import { Countdown, Launches, launchRow, padCount, prepLaunches, thisYear, timeNote, upcoming, useNextLaunch } from './features/launches';
import { Starship, prepStarship } from './features/starship';
import { PromiseDuo, Promises, bySoonest, open, prepPromises, promiseShort } from './features/promises';
import { TOPIC, VersusCharts, milesView, minuteView, newsOf, newsRow, quarterView, segmentView } from './features/shared';
import { Play } from './features/play';
import { ScaleTile, scaleOpts } from './features/scale';
import { Xai, prepXai } from './features/xai';
import { Optimus, prepOptimus } from './features/optimus';
import { Coverage, openSince, prepRobotaxi } from './features/coverage';
import { Sites, prepSites } from './features/spacexmap';

const Globe = lazy(() => import('./three/Globe')), CarScene = lazy(() => import('./three/Car'));

const Move = ({ s }: { s: Row }) => { const p = (s.close - s.prev_close) / s.prev_close * 100; return <span className={p >= 0 ? 'up' : 'down'}>{p >= 0 ? '+' : '−'}{Math.abs(p).toFixed(1)}%</span>; };
const stockCell = (k: string): Cell => { const s = D.stocks[k]; return { label: `${s.name} stock`, value: `$${s.close.toFixed(2)}`, note: <><Move s={s} /> on {shortDay(s.as_of)}</>, href: '#stocks' }; };
const quarterCell = (q: Row[], k: string, label: string, fmt: (v: any) => string, note = ''): Cell => { const r = lastOf(q, k); return { label, value: fmt(r[k]), note: `${note}${qName(r.q)}` }; };
// The daily update names a theme for the headline; img/home.json turns it into one of a few checked photos.
const homePhoto = () => (HOME[D.meta.headline.theme] || HOME.general).photo;
const running = (): Row[] => D.robotaxi.cities.filter((c: Row) => c.status !== 'announced'), driverless = (): Row[] => D.robotaxi.cities.filter((c: Row) => c.status === 'driverless');
const MilesOdo = () => { useTick(200); return <Odometer value={milesNow()} />; };
const useTick = (ms: number) => { const [, set] = useState(0); useEffect(() => { const id = setInterval(() => set(n => n + 1), ms); return () => clearInterval(id); }, [ms]); };

/* What the company pages end with: latest news, latest filing, promises */
const filingId = (f: Row) => { const p = f.url.split('/'); return p.at(p.at(-2).startsWith('xsl') ? -3 : -2); };
const FORMS: Record<string, string> = { '8-K': 'event report', '10-Q': 'quarterly report', '10-K': 'yearly report', 'DEF 14A': 'proxy statement', '424B4': 'prospectus' };
const filingRow = (f: Row): Item => ({ iso: f.filed, id: filingId(f), title: <><span className="tag">{f.company}</span> <a href={f.url}>{f.title}</a></>, line: f.summary, meta: <span>{f.form}{FORMS[f.form] ? `, ${FORMS[f.form]}` : ''}</span> });
function Latest({ name }: { name: string }) {
  const f = D.filings.find((x: Row) => x.company === name), mine = open().filter(x => x.company === name);
  return <Section title="Latest"><div className="grid two"><Tile cls="list"><TileHead title="News" /><Rows of={newsOf(name).slice(0, 4).map(newsRow)} /></Tile><div className="stack"><Tile cls="list"><TileHead title="Latest filing"><More href="#filings">All filings</More></TileHead>{f ? <Rows of={[filingRow(f)]} /> : null}</Tile><Tile cls="list"><TileHead title="Promises"><More href="#promises">All {mine.length}</More></TileHead><Rows of={bySoonest(mine).slice(0, 3).map(promiseShort)} /></Tile></div></div></Section>;
}

const doors: Record<string, () => DoorOf> = {
  robotaxi: () => ({ href: '#robotaxi', name: 'Robotaxi', ...(homePhoto() === 'cybercab-front' ? { pic: 'cybercab', stage: true } : { pic: 'cybercab-front' }), fact: <><b>{num(D.robotaxi.fleet_history.at(-1).total)}</b> registered</> }),
  optimus: () => ({ href: '#optimus', name: 'Optimus', pic: 'optimus-card', fact: <><b>{num(D.optimus.goal.weekly)}</b> robots a week is the goal</> }),
  launches: () => ({ href: '#launches', name: 'Launches', pic: 'streak', fact: <><b>{num(D.launches.counts.total)}</b> in {thisYear()}</> }),
  starship: () => ({ href: '#starship', name: 'Starship', pic: 'ship-bay', fact: <><b>{D.starship_fleet.vehicles.length}</b> current vehicles</> }),
  falcon: () => ({ href: '#falcon', name: 'Falcon', pic: 'falcon-landing', fact: <><b>{Math.max(...D.falcon_fleet.boosters.map((b: Row) => b.flights))}</b> flights, the record</> }),
  sites: () => ({ href: '#sites', name: 'SpaceX map', pic: 'orbit', fact: <><b>{D.spacex_sites.areas.length}</b> places</> }),
  xai: () => ({ href: '#xai', name: 'xAI and Terafab', pic: 'terafab', fact: <><b>{fmt1(D.xai.quarters.at(-1).compute_gw)} GW</b> of AI computers</> }),
  stocks: () => ({ href: '#stocks', name: 'Stocks', pic: 'orbit', fact: <><b>${D.stocks.TSLA.close.toFixed(2)}</b> TSLA</> }),
  filings: () => ({ href: '#filings', name: 'Filings', pic: 'b24-mono', fact: <><b>{shortDay(D.filings[0].filed)}</b> latest</> }),
  promises: () => ({ href: '#promises', name: 'Promises', pic: 'catch', fact: <><b>{open().length}</b> still open</> })
};
// Home: two large doors, then the rest in one row.
const Explore = () => <><div className="grid two lead-doors">{['robotaxi', 'starship'].map(id => <Door key={id} of={doors[id]()} cls="large" />)}</div><div className="grid six">{['launches', 'falcon', 'sites', 'xai', 'stocks', 'promises'].map(id => <Door key={id} of={doors[id]()} />)}</div></>;

/* The Cybercab. The header shows the still render at once and swaps in the live 3D car when it is ready. */
const CarStill = () => <picture><source media="(max-width:759px)" srcSet="img/cybercab-render-s.webp" width="1200" height="788" /><Photo k="cybercab-render" eager /></picture>;
function CarTop() {
  const [live, set] = useState(false);
  return <div className={`cartop${live ? ' live' : ''}`}><CarStill />{power === 'none' ? null : <Suspense fallback={null}><CarScene onReady={() => set(true)} /></Suspense>}</div>;
}
const RENDER_NOTE = 'The car is a 3D model made for this site, not a Tesla image.';
const CarStage = () => <div className="stage"><Photo k="cybercab" /><img className="mirror" src={IMG.cybercab.file} width={IMG.cybercab.w} height={IMG.cybercab.h} alt="" aria-hidden="true" /></div>;

/* Tesla against SpaceX, last quarter both have reported */
function Match() {
  const a = D.tesla.quarters as Row[], b = D.spacex.quarters as Row[], q = a.findLast(r => r.revenue_m != null && b.some(x => x.q === r.q && x.revenue_m != null))?.q; if (!q) return null;
  const t = a.find(r => r.q === q)!, s = b.find(r => r.q === q)!;
  const pair = (label: string, key: string) => { const v = [t[key], s[key]], m = Math.max(...v.map(n => Math.abs(n || 0)), 1); return <div className="match"><h3>{label}</h3>{[['Tesla', 'ink'], ['SpaceX', 'blue']].map(([n, c], i) => <Bar key={n} label={n} share={Math.abs(v[i] || 0) / m} color={c}>{usd(v[i])}</Bar>)}</div>; };
  return <Tile><div className="grid two">{pair('Revenue', 'revenue_m')}{pair('Net income', 'net_income_m')}</div><Foot>{qName(q)}. Source: <Srcs ids={[t.src, s.src]} />.</Foot></Tile>;
}

const TOPICS = (): Opt[] => [['all', 'All'], ...[...new Set<string>(D.updates.map((u: Row) => u.topic))].map(t => [t, TOPIC[t][0]] as Opt)];
function News() {
  const now = today(), y = new Date(); y.setDate(y.getDate() - 1); const yest = y.toLocaleDateString('sv-SE'), opts = TOPICS(), [topic, set] = useSeg('topic', opts), a = D.updates.filter((u: Row) => topic === 'all' || u.topic === topic), [some, all] = useFirst<Row>(a, 6, 'allNews');
  return <section className="wrap block"><div className="grid news"><div><div className="head"><h2>What’s new</h2><div className="side"><Seg name="Topic" opts={opts} value={topic} onChange={set} /></div></div><Tile cls="list"><Grouped of={some.map(newsRow)} name={r => r.iso! >= now ? 'Today' : r.iso === yest ? 'Yesterday' : 'Earlier'} shape={(r, g) => g === 'Earlier' ? r : { ...r, iso: null }} />{all}</Tile></div>
    <div><div className="head"><h2>Next launches</h2></div><Tile cls="list"><Rows of={upcoming().slice(0, 5).map(l => ({ ...launchRow(l), line: null }))} /><More href="#launches">Full schedule</More></Tile><Foot>{timeNote()}</Foot></div></div></section>;
}
const companyPromises = (c: Row) => open().filter(p => c.name.includes(p.company));

function Home() {
  const h = D.meta.headline, k = homePhoto(), n = useNextLaunch(), f = D.robotaxi.fleet_history.at(-1), view = milesView(), [scale, setScale] = useSeg('scale', scaleOpts);
  const go = ({ tesla: ['#robotaxi', 'Open Robotaxi'], 'starship-catch': ['#starship', 'Open Starship'], 'starship-flight': ['#starship', 'Open Starship'], 'starship-ground': ['#starship', 'Open Starship'], 'falcon-launch': ['#launches', 'Open Launches'], 'falcon-landing': ['#falcon', 'Open Falcon'] } as any)[h.theme];
  return <>
    <PageTop title={h.title} text={<>{h.text} <Cite id={h.src} /></>} button={go ? <Button href={go[0]}>{go[1]}</Button> : null} pic={k} cap={<>File photo: <Credit k={k} /></>} cells={[
      n ? { label: 'Next launch', value: <Countdown l={n} />, note: n.mission, href: '#launches' } : { label: `Launches in ${thisYear()}`, value: num(D.launches.counts.total), href: '#launches' },
      { label: 'Robotaxis in Texas', value: num(f.total), note: 'registered', href: '#robotaxi' }, stockCell('TSLA'), stockCell('SPCX')]} />
    {power === 'none' ? null : <Suspense fallback={<div className="globestage night" />}><Globe /></Suspense>}
    <Section title="Robotaxi miles"><div className="tile night car" data-theme="dark"><div className="lead"><b><MilesOdo /></b><span>miles driven autonomously, and counting. {view.fact}</span><Button href="#robotaxi">See where it runs</Button></div><CarStage /><Chart id="home-miles" views={[view]} bare /></div><Foot>{view.note} Sources: <Srcs ids={view.src as string[]} />. <Credit k="cybercab" />, background removed.</Foot></Section>
    <Section title="To scale" id="scale" note="Big numbers, one mark at a time." side={<Seg name="Number" opts={scaleOpts} value={scale} onChange={setScale} />}><ScaleTile which={scale} /></Section>
    <Section title="Play with the numbers" id="play"><Play /></Section>
    <Section title="Explore"><Explore /></Section>
    <News />
    <Section title="Tesla vs SpaceX" side={<More href="#stocks">Every quarter</More>}><Match /></Section>
    <Section title="Promises" side={<More href="#promises">All promises</More>}><PromiseDuo /></Section>
    <Section title="Other companies" side={<More href="#companies">All companies</More>}><div className="cards c3">{D.companies.map((c: Row) => <Card key={c.name} title={c.name} href={`#companies-${slug(c.name)}`} line={c.status} src={<Cite id={c.src} asOf={c.as_of} />} />)}</div></Section>
  </>;
}

// Tesla reports Model 3 and Y together and everything else together. The split inside each is an estimate, and the note says so.
const MODELS = [['model_y', 'Model Y', 'c1'], ['model_3', 'Model 3', 'c2'], ['cybertruck', 'Cybertruck', 'c3'], ['other', 'S, X, Semi, other', 'c4']];
const modelsView = (q: Row[]): View => ({ title: 'Deliveries by model', kind: 'bars', fmt: v => v == null ? 'n/a' : v < 1e4 ? (v / 1000).toFixed(1) + 'K' : fmtK(v), src: ['tsla-q2-deck', 'electrek-models', 'cox-q3', 'driveca-models', 'evwire-q1', 'evelectree-2025'], series: MODELS.map(([key, name, color]) => ({ key, name, color })), rows: q.map(r => ({ src: r.src, label: qName(r.q), ...(r.models || { other: r.deliveries }) })),
  note: 'Totals are Tesla’s. The split is an estimate: Tesla only reports Model 3 and Y as one number, so they are divided by their shares of world registrations. Cybertruck is Cox’s U.S. estimate.' });
function Tesla() {
  const t = D.tesla, q = t.quarters as Row[], v = quarterView, d = lastOf(q, 'deliveries');
  return <>
    <PageTop title="Tesla" text="Cars, energy and autonomy, by the quarter." lead={num(d.deliveries)} label={`vehicles delivered, ${qName(d.q)}`} chart={<Columns name="Deliveries by quarter" rows={q.slice(-6).map(r => ({ label: qName(r.q).replace(/ 20/, ' ’'), n: r.deliveries, text: fmtK(r.deliveries) }))} />} art={<CarTop />} cap={RENDER_NOTE} cells={[quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'storage_gwh', 'Energy storage', x => `${fmt1(x)} GWh`), stockCell('TSLA')]} />
    <Section title="Explore"><div className="grid two">{['robotaxi', 'optimus'].map(id => <Door key={id} of={doors[id]()} cls="large" />)}</div></Section>
    <Section title="By the quarter"><div className="grid two"><Chart id="t-del" views={[modelsView(q)]} /><Chart id="t-rev" views={[segmentView(q, [{ key: 'automotive_m', name: 'Cars', color: 'c2' }, { key: 'energy_m', name: 'Energy', color: 'c3' }, { key: 'services_m', name: 'Services', color: 'c4' }], ['tsla-q2-deck', 'tsla-10q-q3'], 'Cars includes leasing and regulatory credits. Services includes Supercharging, repairs, used cars and insurance.')]} /><Chart id="t-net" views={[v('Net income', 'Net income', 'net_income_m', q, usd, 'c2', 'Profit after all costs and taxes.')]} /><Chart id="t-sto" views={[v('Storage', 'Energy storage, GWh', 'storage_gwh', q, fmt1, 'c3', 'Megapack and Powerwall deployed.')]} /></div></Section>
    <Section title="More measures"><Chart id="t-more" views={[v('Operating income', 'Operating income', 'operating_income_m', q, usd, 'c2'), v('Free cash flow', 'Free cash flow', 'free_cash_flow_m', q, usd, 'c2'), v('FSD', 'FSD subscriptions, millions', 'fsd_subs_m', q, x => x == null ? 'n/a' : x.toFixed(2), 'c4'), v('Production', 'Vehicles built', 'production', q, K, 'c1'), v('Superchargers', 'Supercharger connectors', 'connectors', q, K, 'c3')]} /></Section>
    <Section title="Key figures"><Facts of={t.latest.filter((m: Row) => !['deliveries', 'storage'].includes(m.id))} /></Section>
    <Section title="Rollouts"><Rollouts of={t.rollouts} used={['cybercab-front', 'cybercab']} /></Section>
    <Latest name="Tesla" />
  </>;
}
function SpaceX() {
  const s = D.spacex, q = s.quarters as Row[], v = quarterView, c = D.launches.counts;
  return <>
    <PageTop title="SpaceX" text="Launch, Starlink and AI." lead={num(c.total)} label={`${c.total === 1 ? 'launch' : 'launches'} in ${c.year}, to ${shortDay(c.as_of)}`} pic="b24-mono" cells={[quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'starlink_subs_m', 'Starlink', x => `${fmt1(x)}M`, 'subscribers, '), stockCell('SPCX')]} />
    <Section title="Explore"><div className="grid four">{['launches', 'starship', 'falcon', 'sites'].map(id => <Door key={id} of={doors[id]()} />)}</div></Section>
    <Section title="By the quarter"><div className="grid two"><Chart id="s-rev" views={[segmentView(q, [{ key: 'connectivity_m', name: 'Starlink', color: 'c1' }, { key: 'ai_m', name: 'AI', color: 'c4' }, { key: 'space_m', name: 'Space', color: 'c3' }], ['spcx-q2', 'spcx-10q-q3', 'spcx-prospectus'], '2025 includes xAI, bought in February 2026. Q4 2025 is the full year minus the first nine months.')]} /><Chart id="s-net" views={[v('Net income', 'Net income', 'net_income_m', q, usd, 'c1', 'Q1 2026 is worked out from the six-month total, and Q4 2025 from the full year minus the first nine months.')]} /></div></Section>
    <Section title="More measures"><Chart id="s-more" views={[v('Subscribers', 'Starlink subscribers, millions', 'starlink_subs_m', q, fmt1, 'c1'), v('Launches', 'Launches by quarter', 'launches', q, x => x == null ? 'n/a' : String(x), 'c3')]} /></Section>
    <Section title="Key figures"><Facts of={s.latest.filter((m: Row) => !['launches', 'revenue', 'subs'].includes(m.id))} /></Section>
    <Section title="Rollouts"><Rollouts of={s.rollouts} used={['approach', 'streak', 'ship-bay', 'falcon-landing', 'liftoff']} /></Section>
    <Latest name="SpaceX" />
  </>;
}

/* Robotaxi */
function FleetChart() {
  const all = D.robotaxi.fleet_history.map((r: Row) => ({ ...r, label: day(r.date) })) as Row[], ranges: [string, number][] = [['All', 0], ['30 days', 31]];
  return <Chart id="fleet" views={[
    { tab: 'Total', title: 'Robotaxis registered in Texas', note: D.robotaxi.fleet_note, kind: 'area', fmt: num, ranges, rows: all, series: [{ key: 'model_y', name: 'Model Y', color: 'c1' }, { key: 'cybercab', name: 'Cybercab', color: 'c2' }, ...(all.some(r => r.unlabeled) ? [{ key: 'unlabeled', name: 'Model not known', color: 'c4' }] : [])] },
    { tab: 'Added', title: 'Added since the count before', note: 'Counts are about a week apart, but not evenly spaced.', kind: 'bars', flat: true, fmt: v => v == null ? 'n/a' : '+' + num(v), rows: all.slice(1).map((r, i) => ({ label: shortDay(r.date), n: r.total - all[i].total, src: r.src })).slice(-8), series: [{ key: 'n', name: 'Added', color: 'c2' }] }]} />;
}
function SafetyChart() {
  const s = D.safety_report, dates = [...new Set<string>(s.cities.flatMap((c: Row) => c.weeks.map((w: any) => w[0])))].filter(d => d >= s.period_start.slice(0, 8)).sort(), at = (c: Row, d: string) => c.weeks.filter((w: any) => w[0] <= d).at(-1)?.[1] || 0;
  return <Chart id="safe" views={s.cities.map((c: Row): View => ({ tab: c.city, title: 'Counted miles in each area', note: 'Miles with no safety monitor in the car, from Tesla’s safety report.', kind: 'area', fmt: v => v == null ? 'n/a' : v < 1000 ? num(v) : fmtK(v), src: s.src, series: [{ key: 'm', name: 'Miles', color: 'c1' }], rows: dates.filter(d => d >= c.weeks[0][0]).map(d => ({ date: d, label: `Through the week of ${day(d)}`, m: at(c, d) })) }))} />;
}
function Robotaxi() {
  const r = D.robotaxi, s = D.safety_report, h = r.fleet_history as Row[], phone = useMedia('(max-width:759px)'), [first] = useState(phone);
  const since = (k: string) => { const a = h.at(-1)!, b = h.findLast(x => x.date < a.date && x[k] !== a[k]); return b ? `+${num(a[k] - b[k])} since ${shortDay(h[h.indexOf(b)].date)}` : ''; }, fleetNote: Record<string, string> = { fleet: since('total'), cybercabs: since('cybercab') };
  const per = (u: string): Cell => { const n = pace()[u]; return { label: `Per ${u}`, value: `+${n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : num(n)}`, note: 'miles' }; };
  const miles = <Section title="Autonomous miles" id="miles" key="miles"><Chart id="miles" views={[milesView()]} cls="tall night" /><div className="gap"><Chart id="minute" views={[minuteView()]} /></div></Section>, where = <Coverage key="where" />;
  return <>
    <PageTop title="Robotaxi" text={`Tesla’s own ride service. ${driverless().length} areas run with nobody at the wheel.`} lead={<MilesOdo />} label="miles driven autonomously" button={<Button href="#robotaxi-where">Find your city</Button>} art={<CarTop />} cap={<>Estimate from <Cite id="tesla-robotaxi" asOf={usDay(D.robotaxi_miles.read_at)} />, {D.robotaxi_miles.pace ? 'at the pace of its last full day' : 'at Tesla’s stated pace'}. {RENDER_NOTE}</>} cells={['minute', 'hour', 'day', 'week', 'month', 'year'].map(per)} />
    {/* On a phone the city finder comes first, because that is what people open the page for. */}
    {first ? [where, miles] : [miles, where]}
    <Section title="Fleet"><Stats cells={r.metrics.map((m: Row) => ({ label: m.label, value: m.display, note: <>{fleetNote[m.id] ? <><strong>{fleetNote[m.id]}</strong><br /></> : null}{m.note}</> }))} src={<From of={r.metrics} />} /><div className="gap"><FleetChart /></div></Section>
    <Section title="Safety" id="safety" note={`Tesla’s own report to ${day(s.as_of)}, then newer federal crash reports. They cover different dates and miles, so they do not match.`}><div className="grid seven"><SafetyChart /><Tile cls="vs"><TileHead title="Tesla against its human-driver estimate" /><p>{fmtK(s.total)} miles with no safety monitor, {shortDay(s.period_start)} to {day(s.as_of)}.</p>{s.safety.map((x: Row) => { const m = Math.max(x.value, x.human_estimate); return <div className="match" key={x.label}><h4>{x.label}</h4><Bar label="Robotaxi" share={x.value / m} color="c1">{num(x.value)}</Bar><Bar label="Human estimate" share={x.human_estimate / m} color="mute">{num(x.human_estimate)}</Bar></div>; })}<Foot>Tesla’s own figures. Source: <Cite id={s.src} asOf={s.as_of} />.</Foot></Tile></div>
      <div className="gap"><Stats cells={[...[['After dark', 'after_dark'], ['Rush hour', 'rush_hour'], ['Rain', 'rain']].map(([l, k]) => ({ label: l, value: fmtK(s.conditions[k]), note: 'miles, no monitor' })), ...r.safety.map((m: Row) => ({ label: m.label, value: m.display, note: m.note }))]} src={<From of={[s, ...r.safety]} />} /></div></Section>
    <Section title="Milestones"><Tile cls="list"><Rows of={[...r.timeline].reverse().map((t: Row) => ({ iso: t.date, title: t.title, line: t.text, meta: <Cite id={t.src} /> }))} /></Tile></Section>
  </>;
}

const SORTS: Opt[] = [['flights', 'Most flown'], ['last', 'Latest flight'], ['id', 'Serial number']];
const sorter: Record<string, (a: Row, b: Row) => number> = { flights: (a, b) => b.flights - a.flights, last: (a, b) => (b.last_flight || '') < (a.last_flight || '') ? -1 : 1, id: (a, b) => a.id < b.id ? -1 : 1 };
function Fleet({ sort }: { sort: string }) {
  const all = D.falcon_fleet.boosters as Row[], max = Math.max(...all.map(b => b.flights)), [some, more] = useFirst([...all].sort(sorter[sort]), 10, 'allFalcons');
  return <Tile cls="list"><div className="fleet head"><span>Booster</span><span>Flights</span><span /><span>Landings</span><span>Last flight</span></div>{some.map((b, i) => <div key={b.id} className="fleet" data-id={b.id}><b>{b.id}</b><b className="n">{b.flights}</b><i><s className="fill" style={{ width: `${b.flights / max * 100}%`, animationDelay: `${Math.min(i, 20) * .04}s` }} /></i><span className="l">{b.landings}<em> landings</em></span><span className="date">{b.last_flight ? day(b.last_flight) : 'Not flown yet'}</span></div>)}{more}</Tile>;
}
function Falcon() {
  const f = D.falcon_fleet, b = f.boosters as Row[], sum = (k: string) => b.reduce((a, x) => a + x[k], 0), top = [...b].sort(sorter.flights), best = top[0], last = [...b].sort(sorter.last)[0], [sort, set] = useSeg('falcons', SORTS);
  return <>
    <PageTop title="Falcon" text="Land, check, fly again." lead={best.flights} label={`flights by ${best.id}, the most of any active booster`} chart={<Bars color="blue" rows={top.slice(0, 3).map(x => ({ label: x.id, n: x.flights }))} />} pic="falcon-landing" cells={[{ label: 'Active boosters', value: b.length }, { label: 'Flights', value: num(sum('flights')), note: 'between them' }, { label: 'Landings', value: num(sum('landings')), note: 'between them' }, { label: 'Latest to fly', value: last.id, note: day(last.last_flight), href: `#falcon-${last.id.toLowerCase()}` }]} />
    <Section title="Boosters" side={<Seg name="Sort by" opts={SORTS} value={sort} onChange={set} />}><Fleet sort={sort} /><Foot><Cite id={f.src} asOf={f.as_of} />. Boosters with 0 flights are listed as active but have not flown.</Foot></Section>
  </>;
}
function prepFalcon(arg: string) {
  const all = D.falcon_fleet.boosters as Row[], b = all.find(x => x.id.toLowerCase() === arg); if (!b) return '';
  if ([...all].sort(sorter[ui.get('falcons') || 'flights']).indexOf(b) > 9) ui.set('allFalcons', true); return `[data-id="${b.id}"]`;
}

function PriceChart({ name }: { name: string }) {
  const box = useRef<HTMLDivElement>(null), theme = useTheme(), [bad, setBad] = useState(false);
  useEffect(() => {
    const s = document.createElement('script'), w = document.createElement('div'), el = box.current; if (!el) return;
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js'; s.async = true; s.onerror = () => setBad(true);
    s.textContent = JSON.stringify({ symbols: [[name + '|6M']], width: '100%', height: '100%', locale: 'en', colorTheme: theme, isTransparent: true, chartType: 'area' });
    w.className = 'tradingview-widget-container'; w.style.cssText = 'width:100%;height:100%'; w.innerHTML = '<div class="tradingview-widget-container__widget"></div>'; w.append(s); el.append(w); return () => { el.innerHTML = ''; };
  }, [theme, bad]);
  return bad ? <div className="tv no" key="no"><p className="empty">The live price chart could not load here. <a href={`https://www.tradingview.com/symbols/${name.replace(':', '-')}/`}>Open it on TradingView</a>.</p></div> : <div className="tv" key="live" ref={box} />;
}
function Stocks() {
  // A percentage only makes sense between two profits; otherwise the earlier figure is given.
  const change = (r: Row, p: Row, k: string) => p?.[k] == null ? '' : p[k] > 0 && r[k] > 0 ? <><span className={r[k] >= p[k] ? 'up' : 'down'}>{r[k] >= p[k] ? '+' : '−'}{Math.abs((r[k] - p[k]) / p[k] * 100).toFixed(0)}%</span> on {qName(p.q)}</> : `from ${usd(p[k])} in ${qName(p.q)}`;
  const company = (k: string, page: string, all: Row[]) => { const v = D.stocks[k], r = lastOf(all, 'revenue_m'), p = all[all.indexOf(r) - 1]; return <article className="tile company"><TileHead title={<a href={`#${page}`}>{v.name}</a>}><span className="tag">{v.exchange}: {k}</span></TileHead><div className="lead"><b>${v.close.toFixed(2)}</b><span><Move s={v} /> from the day before. Close on {shortDay(v.as_of)}.</span></div><dl><dt>Market value</dt><dd>${(v.market_cap / 1e12).toFixed(2)}T</dd><dt>Revenue, {qName(r.q)}</dt><dd>{usd(r.revenue_m)}<small>{change(r, p, 'revenue_m')}</small></dd><dt>Net income, {qName(r.q)}</dt><dd>{usd(r.net_income_m)}<small>{change(r, p, 'net_income_m')}</small></dd></dl><Foot>{v.note ? v.note + ' ' : ''}<From of={[v, { src: v.market_cap_src, as_of: v.market_cap_as_of }, { src: r.src }]} /></Foot></article>; };
  return <><PageTop title="Stocks" text="Tesla and SpaceX, side by side." /><section className="wrap close" aria-label="Prices"><h2 className="vh">Prices</h2><div className="grid two">{company('TSLA', 'tesla', D.tesla.quarters)}{company('SPCX', 'spacex', D.spacex.quarters)}</div></section>
    <Section title="Price charts" note="Live from TradingView."><div className="grid two">{Object.entries<any>(D.stocks).map(([k, v]) => <Tile key={k}><TileHead title={v.name}><span className="tag">{k}</span></TileHead><PriceChart name={`${v.exchange}:${k}`} /></Tile>)}</div></Section>
    <Section title="Quarter by quarter"><VersusCharts /></Section></>;
}
function Filings() {
  const f = D.filings as Row[], count = (k: string, v: string) => f.filter(x => x[k] === v).length, forms = [...new Set(f.map(x => x.form))].sort((a, b) => count('form', b) - count('form', a));
  const companies: Opt[] = [['all', 'Both', f.length], ['Tesla', 'Tesla', count('company', 'Tesla')], ['SpaceX', 'SpaceX', count('company', 'SpaceX')]], kinds: Opt[] = [['all', 'All forms'], ...forms.map(x => [x, x] as Opt)], [c, setC] = useSeg('company', companies), [form, setForm] = useSeg('form', kinds), [q, setQ] = useUI<string>('q', ''), s = q.trim().toLowerCase();
  const a = f.filter(x => (c === 'all' || x.company === c) && (form === 'all' || x.form === form) && (!s || `${x.title} ${x.summary || ''} ${x.form} ${x.company}`.toLowerCase().includes(s)));
  const newest = (who: string) => { const x = f.find(y => y.company === who), l = f.find(y => y.company === who && y.form === '10-Q'); return x ? <article className="tile filed"><TileHead title={who}><span className="tag">{x.form}</span></TileHead><div><p className="title"><a href={x.url}>{x.title}</a></p>{x.summary ? <p>{x.summary}</p> : null}<p className="src">Filed {day(x.filed)}</p></div>{l ? <p className="also"><span>Latest quarterly report</span><span><a href={l.url}>{l.title.replace('Quarterly report, ', '')}</a>, filed {day(l.filed)}</span></p> : null}</article> : null; };
  return <><PageTop title="SEC filings" text="What Tesla and SpaceX have told the regulator." /><section className="wrap close" aria-label="Latest from each"><h2 className="vh">Latest from each</h2><div className="grid two">{newest('Tesla')}{newest('SpaceX')}</div></section>
    <Section title="All filings"><div className="filters"><Seg name="Company" opts={companies} value={c} onChange={setC} /><Seg name="Form" opts={kinds} value={form} onChange={setForm} /><input type="search" placeholder="Search filings" aria-label="Search filings" value={q} onChange={e => setQ(e.target.value)} /></div><Tile cls="list">{a.length ? <Grouped of={a.map(filingRow)} name={r => part(r.iso!, { month: 'long', year: 'numeric' })} /> : <p className="empty">No filings match. Clear the search or pick another form.</p>}</Tile><Foot>A selection, newest first. Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>.</Foot></Section></>;
}
function Companies() {
  return <><PageTop title="Companies" text="The rest of Elon Musk’s businesses. Tesla and SpaceX have their own pages." /><section className="wrap close" aria-label="Companies"><div className="grid three columns">{D.companies.map((c: Row) => {
    const news = newsOf(c.name).slice(0, 3), p = bySoonest(companyPromises(c));
    return <article key={c.name} className="tile company-col" id={`c-${slug(c.name)}`}><div><h2>{c.name}</h2><p className="what-it-does">{c.what}{c.name.startsWith('xAI') ? <>, owned by <a href="#spacex">SpaceX</a>. <a href="#xai">See its page</a></> : null}</p><p className="said">{c.status}</p></div>
      {p.length ? <div><h3>{p[0].target ? 'Next promise' : 'Promised, no date'}</h3><Rows of={p.map(x => p[0].target ? promiseShort(x) : { ...promiseShort(x), when: null })} /></div> : null}{news.length ? <div><h3>Latest news</h3><Rows of={news.map(newsRow)} /></div> : null}<p className="src"><Cite id={c.src} asOf={c.as_of} />. <a href={c.link}>{c.link.replace(/^https:\/\/(www\.)?/, '')}</a></p></article>;
  })}</div></section></>;
}
const by4 = <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>;
function Credits() {
  const rows: ReactNode[][] = [['Robotaxi outlines', <><a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://robotaxitracker.com">Robotaxi Tracker</a></>, <>{by4} (Robotaxi Tracker)</>], ['Starship status', <a href="https://starshipdesk.com/vehicles/">Starship Desk</a>, ''], ['Launch data', <a href="https://thespacedevs.com/">The Space Devs</a>, ''], ['Earth by day and night', <><a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>, made from NASA imagery, resized</>, by4], ['Satellite photos', 'Copernicus Sentinel-2, 2026, European Union', 'Free to use with credit'], ['Base map', <><a href="https://www.naturalearthdata.com/">Natural Earth</a>, drawn with MapLibre</>, 'Public domain'], ['Cybercab and Starship in 3D', 'Models made for this site, drawn live with three.js', 'Not Tesla or SpaceX images'], ['Most promise quotes', <><a href="https://twoweeks.lol">twoweeks.lol</a>, shortened</>, by4], ['Typeface', 'Geist, by Vercel', '']];
  return <><PageTop title="Credits" text="Photos are cropped, toned and compressed. NASA photos do not imply NASA endorses this site." /><section className="wrap close"><Tile cls="list"><Table heads={['Photo', 'By', 'License', 'Changes']} rows={Object.values(IMG).map(p => [<a href={p.url}>{p.alt}</a>, p.credit, p.license, p.changes])} /></Tile></section><Section title="Data and tools"><Tile cls="list"><Table heads={['What', 'From', 'Terms']} rows={rows} /></Tile></Section></>;
}

export const VIEW: Record<string, () => ReactNode> = { home: Home, tesla: Tesla, spacex: SpaceX, robotaxi: Robotaxi, launches: Launches, starship: Starship, promises: Promises, falcon: Falcon, sites: Sites, xai: Xai, optimus: Optimus, stocks: Stocks, filings: Filings, companies: Companies, credits: Credits };
// Before a page is drawn: opens what the link asks for, and returns where on the page it is.
export const PREP: Record<string, (arg: string) => string> = {
  home: a => ['scale', 'play', 'now'].includes(a) ? '#' + a : '', launches: a => a ? prepLaunches(a) : '', starship: prepStarship, promises: prepPromises, falcon: prepFalcon, sites: prepSites, xai: prepXai, optimus: prepOptimus, robotaxi: prepRobotaxi,
  filings: a => a ? `[data-id="${CSS.escape(a)}"]` : '', companies: a => a ? `#c-${CSS.escape(a)}` : ''
};
export { filingId };
