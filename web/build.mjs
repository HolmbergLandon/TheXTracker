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
for (const f of readdirSync(app)) if (!['builds.json', 'LICENSES.txt'].includes(f) && !builds.flat().includes(f)) rmSync(resolve(app, f));
cpSync(resolve(here, 'dist/app'), app, { recursive: true });
cpSync(resolve(here, 'dist/index.html'), resolve(root, 'index.html'));
// The licences of everything that ends up in the built files.
const lock = JSON.parse(readFileSync(resolve(here, 'package-lock.json'), 'utf8')).packages, licences = [['Geist typeface', resolve(here, 'src/fonts/geist-LICENSE.txt')]];
for (const [dir, p] of Object.entries(lock)) {
  if (!dir || p.dev || p.optional || dir.includes('/@types/') || !existsSync(resolve(here, dir))) continue;
  const file = readdirSync(resolve(here, dir)).find(f => /^licen[sc]e/i.test(f));
  licences.push([`${dir.split('node_modules/').at(-1)} ${p.version}`, file ? resolve(here, dir, file) : null, p.license]);
}
writeFileSync(resolve(app, 'LICENSES.txt'), licences.map(([name, file, kind]) => `${name}\n\n${file ? readFileSync(file, 'utf8').trim() : `License: ${kind || 'see the package'}`}\n`).join(`\n${'-'.repeat(60)}\n\n`));
writeFileSync(list, JSON.stringify(builds, null, 1) + '\n');
rmSync(resolve(here, 'dist'), { recursive: true });
