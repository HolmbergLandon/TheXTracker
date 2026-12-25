// Builds the site and puts it in the repository root, where GitHub Pages serves it from.
// The files of the build before are kept once, so a visitor whose browser still holds the old page can go on using it.
import { build } from 'vite';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const here = import.meta.dirname, root = resolve(here, '..'), app = resolve(root, 'app'), list = resolve(app, 'builds.json');
await build({ root: here });
const files = readdirSync(resolve(here, 'dist/app')), before = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : [];
const same = JSON.stringify([...files].sort()) === JSON.stringify([...(before[0] || [])].sort()), builds = same ? before : [files, ...before].slice(0, process.argv.includes('--fresh') ? 1 : 2);
mkdirSync(app, { recursive: true });
for (const f of readdirSync(app)) if (f !== 'builds.json' && !builds.flat().includes(f)) rmSync(resolve(app, f));
cpSync(resolve(here, 'dist/app'), app, { recursive: true });
cpSync(resolve(here, 'dist/index.html'), resolve(root, 'index.html'));
writeFileSync(list, JSON.stringify(builds, null, 1) + '\n');
rmSync(resolve(here, 'dist'), { recursive: true });
