# TheXTracker data format (version 1)

The site is static HTML/CSS/JS. Everything that changes lives in `data/*.json`; the daily agent edits only the files in `data/`. No build step.

## Rules for every file
- Valid UTF-8 JSON. Numbers are plain numbers (`486532`), never strings. Unknown is `null`, never a guess.
- Dates are `YYYY-MM-DD`. Times are UTC ISO 8601 with `Z`.
- Every fact carries `as_of` (the date the figure was true, not the date it was scanned) and `src`, an id defined in `data/sources.json`.
- Never overwrite a figure with an older `as_of`. Append to history arrays, oldest first; do not rewrite past points unless correcting one.
- Prefer primary sources (SEC, company IR, NHTSA, Texas DMV, FAA). If sources disagree, use the better one and say so in `note`.
- `status` values are fixed lists (below). Text is plain text, no HTML.
- Run `node tools/validate.mjs` before committing. If it fails, do not publish.

## Files
| File | Top level | Refresh |
|---|---|---|
| `meta.json` | `{schema:1, updated:"UTC time of last run", headline:{title, text, src}, notes}`. The headline is the lead story on the home page | every run |
| `sources.json` | `{ "<id>": {name, url, kind:"primary"\|"press"\|"tracker"\|"reference"} }` | when a new source is used |
| `updates.json` | array, newest first: `{date, topic, title, text, src}`; topic is `tesla`,`spacex`,`robotaxi`,`launch`,`filing`,`other`. For an X post, add `post_url` and write our own one-line summary, never the post's text | every run, keep 60 |
| `stocks.json` | `{TSLA:{...}, SPCX:{...}}`, each `{name, exchange, close, prev_close, as_of, src, market_cap, market_cap_as_of, market_cap_src, note}`. No stored price history: the price charts are an embedded TradingView widget | each trading day |
| `tesla.json` | `{quarters:[{q:"2026-Q3", production, deliveries, storage_gwh, revenue_m, net_income_m, operating_income_m, free_cash_flow_m, fsd_subs_m, connectors, src}], latest:[metric], rollouts:[rollout]}` | quarterly; rollouts on news |
| `spacex.json` | `{quarters:[{q, ai_m, connectivity_m, space_m, revenue_m, net_income_m, launches, starlink_subs_m, src}], latest:[metric], rollouts:[rollout], starship:[flight]}` | quarterly; flights as flown |
| `robotaxi.json` | `{cities:[city], fleet_history:[{date, cybercab, model_y, unlabeled, total, src}], fleet_note, metrics:[metric], safety:[metric], timeline:[{date,title,text,src}]}` | daily |
| `launches.json` | `{upcoming:[launch], recent:[launch], as_of, counts:{year, falcon_9, falcon_heavy, starship, total, failures, as_of, src}}` | daily |
| `filings.json` | array, newest first: `{company:"Tesla"\|"SpaceX", form, filed, title, summary, url}`, url on sec.gov | daily |
| `companies.json` | array: `{name, what, status, as_of, src, link}` for the other Musk companies | on news |
| `starship_fleet.json` | `{as_of, stages, vehicles:[vehicle]}`. The ship and booster page | daily |
| `falcon_fleet.json` | `{as_of, src, boosters:[{id, flights, landings, last_flight}]}`, active boosters only | daily |
| `launch_sites.json` | array of pads: `{id, name, site, lat, lon, vehicles, status, note, as_of, src}`; status is `active`, `idle` or `construction` | on news |
| `launch_history.json` | `{as_of, src, columns, rows:[[date, vehicle, pad id, result, mission]]}`, oldest first, one row per SpaceX launch, dates in UTC. Feeds the calendar, the pace chart, the month chart and the launches per pad | add a row when a launch flies |
| `robotaxi_coverage.json` | GeoJSON: one current feature per city, plus optional older outlines | when an area changes |

`launch_history.json` must hold as many rows for the current year as `launches.json` `counts.total`. The validator checks this.

## Shapes
- metric: `{id, label, value, unit, display, as_of, src, note}`. `display` is what the page prints; `value` is the number behind it.
- rollout: `{name, status, text, as_of, src, photo}`; `photo` is an optional key from `img/photos.json`; status is `live`, `ramping`, `testing`, `planned` or `delayed`.
- fleet_history: `cybercab + model_y + unlabeled = total`. Vehicles registered with the Texas DMV, not vehicles operating.
- flight: `{n, date, booster, ship, launch, booster_result, ship_result, src}`; launch is `success`, `failure` or `planned`; results are `caught`, `splashdown`, `lost`, `none` or `planned`.
- city: `{name, state, status, since, vehicles:["Cybercab","Model Y"], driver, note, as_of, src, lon, lat}`; `lon` and `lat` place the map pin; status is `driverless`, `safety-driver`, `live` (running, driver status not confirmed) or `announced`.
- launch: `{id, mission, vehicle, net, precision, site, status, note, src}`; precision is `time`, `day`, `month` or `quarter`. With `month` or `quarter`, `net` is the first day of that period, and the page prints only the period. status is `go`, `tbc`, `tbd`, `success`, `failure` or `partial`. When a launch flies, move it from `upcoming` to `recent`.
- vehicle: `{id, kind, stage, note, location, as_of, flights, src, url}`; kind is `ship` or `booster`; stage is `building` (parts seen), `stacked` (fully assembled), `testing`, `recovered` (flown and got back) or `expended`. `url` is its page on Starship Desk. Keep the link, because the credit depends on it. Drop expended vehicles after about four flights.
- coverage feature: properties are `{city, area_sq_mi, as_of, shape, src}`; `city` matches a name in `robotaxi.json`. shape is `outline` (the real edge, a Polygon), `circle` (only the size is known: a Point, and the page draws a dashed circle of that size) or `earlier` (an older outline, shown in white). **Only use outlines published under a license that allows reuse.** Robotaxi Tracker's are CC BY 4.0. The newer outlines in EwoutH's repository have no stated license, so use only their size.

## Photos
`img/photos.json` lists every photo with its credit, license and source page. The daily agent does not add photos. A photo named `vehicle-<id>` in lower case, such as `vehicle-s44`, is shown for that ship or booster in place of the stand-in for its stage.
