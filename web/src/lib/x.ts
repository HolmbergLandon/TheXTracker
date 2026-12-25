// Photos of a single ship or booster, and some clips, live on X and belong to whoever took them, so they are shown as X's own embedded post, never copied.
declare global { interface Window { twttr: any } }
let lib: Promise<any> | null = null;
export const loadX = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.onload = () => window.twttr.ready(ok); s.onerror = () => { lib = null; no(new Error('X did not load')); }; document.head.append(s); });
export const post = async (url: string, box: HTMLElement, theme: string) => { const x = await loadX(); return box.isConnected ? x.widgets.createTweet(url.split('/').pop(), box, { theme, conversation: 'none', dnt: true, align: 'center', width: 440 }) : null; };
