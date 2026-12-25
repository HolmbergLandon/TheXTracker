import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import './motion.css';
import { load } from './lib/core';
import { App } from './App';
import { followPointer } from './ui/pointer';

const Sorry = () => <p className="wrap loading">The data could not be loaded. Reload the page to try again.</p>;
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <Sorry /> : this.props.children; } }
// A page left open over an update may ask for a file that is gone. One reload brings the new page.
addEventListener('vite:preloadError', e => { try { if (Date.now() - +(sessionStorage.getItem('reloaded') || 0) < 6e4) return; sessionStorage.setItem('reloaded', String(Date.now())); } catch { return; } e.preventDefault(); location.reload(); });

const root = createRoot(document.getElementById('root')!);
load().then(() => { followPointer(); root.render(<Guard><App /></Guard>); }, e => { console.error(e); root.render(<Sorry />); }).finally(() => document.body.classList.add('ready'));
