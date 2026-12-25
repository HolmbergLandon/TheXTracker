// The frame around every page: header, section row, phone bar, footer, search and menu.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { D } from './lib/core';
import { GROUPS, groupOf, pageName, route } from './lib/routes';
import { setTheme, useTheme } from './lib/store';
import { again, keep, placeKey, savePlace, start } from './lib/history';
import { Menu, Search } from './features/search';
import { PREP, VIEW } from './pages';

const TOP: [string, string, string][] = [['tesla', 'tesla', 'Tesla'], ['spacex', 'spacex', 'SpaceX'], ['xai', 'xai', 'xAI'], ['stocks', 'money', 'Money'], ['promises', 'promises', 'Promises'], ['companies', 'companies', 'Companies']];
const DOCK: [string, string, string][] = [['home', 'home', 'Home'], ['tesla', 'tesla', 'Tesla'], ['spacex', 'spacex', 'SpaceX'], ['stocks', 'money', 'Money']];

// A dialog has its own history entry, so Back closes it and stays on the page. Following a link inside replaces that entry.
function Dialog({ id, name, open, close, children }: { id: string; name: string; open: boolean; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const d = ref.current!; if (open && !d.open) { d.showModal(); history.pushState({ k: placeKey(), dialog: true }, ''); } else if (!open && d.open) d.close(); }, [open]);
  useEffect(() => { const back = () => { if (!history.state?.dialog) ref.current?.close(); }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const closed = () => { if (history.state?.dialog) history.back(); close(); };
  const click = (e: React.MouseEvent) => {
    const d = ref.current!, a = (e.target as Element).closest('a'); if (e.target === d) return d.close(); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); savePlace();
    if (a.hash === location.hash || (a.hash === '#home' && !location.hash)) { d.addEventListener('close', () => setTimeout(() => again(), 60), { once: true }); return d.close(); }
    location.replace(a.hash); d.close();
  };
  return <dialog id={id} aria-label={name} ref={ref} onClick={click} onClose={closed}>{open ? children : null}</dialog>;
}

export function App() {
  const [page, draw] = useState(''), theme = useTheme(), [open, setOpen] = useState(''), group = groupOf(page || route()[0]), list = GROUPS[group] || [], main = useRef<HTMLElement>(null), mac = /Mac|iP(hone|ad)/.test(navigator.platform);
  useEffect(() => { const p = { draw, prep: (page: string, arg: string) => PREP[page]?.(arg) || '' }; keep(p); queueMicrotask(() => start(p)); }, []);
  useEffect(() => { document.title = !page || page === 'home' ? 'TheXTracker' : `${pageName(page)} | TheXTracker`; document.body.classList.toggle('home', page === 'home'); }, [page]);
  useEffect(() => { const key = (e: KeyboardEvent) => { const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !(e.target as Element).closest('input,textarea,select,dialog'); if (slash || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); setOpen(o => o || 'search'); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  const View = VIEW[page], shut = (id: string) => () => { (document.getElementById(id) as HTMLDialogElement).close(); };
  const current = (g: string, id: string) => g === group ? list.length > 1 && page !== id ? 'true' : 'page' : undefined;
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="bar"><div className="wrap"><a className="brand" href="#home">TheXTracker</a>
      <nav className="groups" aria-label="Sections">{TOP.map(([id, g, name]) => <a key={id} href={`#${id}`} aria-current={current(g, id)}>{name}</a>)}</nav>
      <div className="tools"><button type="button" className="find" aria-haspopup="dialog" aria-label="Search" onClick={() => setOpen('search')}><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" /><path d="M13 13l4 4" /></svg><span>Search</span><kbd>{mac ? '⌘K' : '/'}</kbd></button>
        <button type="button" className="icon" id="theme" aria-label={`Switch to the ${theme === 'dark' ? 'light' : 'dark'} theme`} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" className="half" /></svg></button></div></div></header>
    <nav className="pages" aria-label="Pages in this section" hidden={list.length < 2}><div className="wrap">{list.length > 1 ? list.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined}>{name}</a>) : null}</div></nav>
    <main id="main" tabIndex={-1} ref={main}>{View ? <View key={page} /> : null}</main>
    <footer><div className="wrap"><p>Data last updated {new Date(D.meta.updated).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}.</p>
      <p>TheXTracker is an independent site. It is not affiliated with or endorsed by Elon Musk, Tesla, SpaceX, NASA or anyone else shown. Figures come from the linked sources and can be wrong or out of date. Nothing here is investment advice.</p>
      <p><a href="#credits">Photo and data credits</a></p></div></footer>
    <nav className="dock" aria-label="Main">{DOCK.map(([id, g, name]) => <a key={id} href={`#${id}`} aria-current={current(g, id)}>{name}</a>)}<button type="button" aria-haspopup="dialog" aria-current={DOCK.some(d => d[1] === group) ? undefined : 'true'} onClick={() => setOpen('menu')}>Menu</button></nav>
    <Dialog id="menu" name="All pages" open={open === 'menu'} close={() => setOpen('')}><Menu page={page} close={shut('menu')} /></Dialog>
    <Dialog id="search" name="Search" open={open === 'search'} close={() => setOpen('')}><Search close={shut('search')} /></Dialog>
  </>;
}
