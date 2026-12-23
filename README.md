# TheXTracker

A static site covering Tesla, SpaceX and Elon Musk's other companies.

- `index.html`, `style.css`, `app.js`: the site. No build step.
- `data/*.json`: everything that changes. See `DATA-FORMAT.md`.
- `tools/validate.mjs`: checks the data files. Run `node tools/validate.mjs` before committing.

Preview it with `python3 -m http.server` in this folder, then open http://localhost:8000.

To host it, open the repository's Settings, then Pages, and deploy from the `main` branch, root folder.
