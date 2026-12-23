# TheXTracker

A static site covering Tesla, SpaceX and Elon Musk's other companies.

- `index.html`, `style.css`, `js/`: the site. No build step.
- `img/`: photos, with credits and licenses in `img/photos.json`.
- `map/`: base map, made from Natural Earth (public domain).
- `vendor/`: MapLibre GL JS and the Geist typeface, with their licenses.
- `data/*.json`: everything that changes. See `DATA-FORMAT.md`.
- `tools/validate.mjs`: checks the data files. Run `node tools/validate.mjs` before committing.

Preview it with `python3 -m http.server` in this folder, then open http://localhost:8000.

To host it, open the repository's Settings, then Pages, and deploy from the `main` branch, root folder.
