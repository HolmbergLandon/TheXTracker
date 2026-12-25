// A tall section whose scene stays on screen while the page scrolls through its steps.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { glide } from '../ui/kit';

export type Beat = { title: string; body: ReactNode; big?: ReactNode; label?: ReactNode };
export function useStory(n: number) {
  const root = useRef<HTMLElement>(null), at = useRef(0), [step, set] = useState(0), [on, setOn] = useState(false);
  useEffect(() => {
    // How far through: 0 when the scene has just filled the screen, n - 1 at the last step.
    const read = () => { const r = root.current!.getBoundingClientRect(), room = r.height - innerHeight; at.current = Math.max(0, Math.min(1, -r.top / Math.max(1, room))) * (n - 1); set(Math.round(at.current)); };
    read(); addEventListener('scroll', read, { passive: true }); addEventListener('resize', read);
    const o = new IntersectionObserver(e => setOn(e.at(-1)!.isIntersecting), { rootMargin: '200px' }); o.observe(root.current!);
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); o.disconnect(); };
  }, [n]);
  const go = (i: number) => { const r = root.current!; scrollTo({ top: scrollY + r.getBoundingClientRect().top + (r.offsetHeight - innerHeight) * i / (n - 1), behavior: 'smooth' }); };
  return { root, at, step, on, go };
}
export function Story({ id, name, story: s, beats, note, cls = '', children, corner }: { id: string; name: string; story: ReturnType<typeof useStory>; beats: Beat[]; note: ReactNode; cls?: string; children: ReactNode; corner?: ReactNode }) {
  const skip = () => glide(s.root.current!.nextElementSibling);
  return <section className={`story night ${cls}`} id={id} data-theme="dark" ref={s.root} style={{ '--n': beats.length } as any} aria-label={name}><div className="hold"><div className="scene" aria-hidden="true">{children}</div>
    <div className="wrap"><div className="beats">{beats.map((b, i) => <div key={i} className={`beat${i === s.step ? ' on' : i < s.step ? ' gone' : ''}`}><h2>{b.title}</h2>{b.big != null ? <div className="lead"><b>{b.big}</b><span>{b.label}</span></div> : null}<p>{b.body}</p></div>)}</div>
      {corner ? <div className="corner">{corner}</div> : null}
      <div className="jumps"><div role="group" aria-label={`Steps of ${name}`}>{beats.map((b, i) => <button type="button" key={i} aria-current={i === s.step ? 'step' : undefined} aria-label={b.title} data-tip={b.title} onClick={() => s.go(i)} />)}</div><button type="button" className="skipit" onClick={skip}>Skip</button></div>
      <p className="cap">{note}</p></div></div></section>;
}
