import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The page reads data/, img/ and map/ from the repository root at run time, so the daily update never needs a build.
// The dev server passes those folders through; the built page finds them beside itself.
const root = resolve(import.meta.dirname, '..');
const types: Record<string, string> = { '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const shared = {
  name: 'shared-folders',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = decodeURIComponent((req.url || '').split('?')[0]), file = resolve(root, '.' + path);
      if (!/^\/(data|img|map|models)\//.test(path) || !file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return next();
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream'); createReadStream(file).pipe(res);
    });
  }
};

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), shared],
  build: { outDir: 'dist', assetsDir: 'app', target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 2048 }
});
