# TheXTracker

A static site covering Tesla, SpaceX and Elon Musk's other companies.

- `web/`: the source of the site, in React and TypeScript. The live 3D scenes use three.js, the maps MapLibre.
- `index.html`, `app/`: the built site, made from `web/`. Don't edit these by hand.
- `img/`: photos, with credits and licenses in `img/photos.json`.
- `map/`: base map, made from Natural Earth (public domain).
- `models/`: the 3D Cybercab and its still pictures, made for this site.
- `data/*.json`: everything that changes. See `DATA-FORMAT.md`.
- `tools/validate.mjs`: checks the data files. Run `node tools/validate.mjs` before committing.

To change the site, edit `web/src`, then:

```
cd web
npm install
npm run dev      # shows the site while you work
npm run build    # checks it and writes index.html and app/
```

Commit the source and the built files together. New data needs no build: the page reads `data/` each time it opens.

Preview the built site with `python3 -m http.server` in this folder, then open http://localhost:8000.

To host it, open the repository's Settings, then Pages, and deploy from the `main` branch, root folder.
