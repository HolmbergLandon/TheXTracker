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
| `meta.json` | `{schema:1, updated:"UTC time of last run", headline:{title, text, src, theme}, notes}`. The headline is the lead story on the home page. `theme` picks the photo behind it and must be a name in `img/home.json`, where `use` says when each one fits; use `general` in any doubt | every run |
| `sources.json` | `{ "<id>": {name, url, kind:"primary"\|"press"\|"tracker"\|"reference"} }` | when a new source is used |
| `updates.json` | array, newest first: `{date, topic, title, text, src}`; topic is `tesla`,`spacex`,`robotaxi`,`launch`,`filing`,`other`. For an X post, add `post_url` and write our own one-line summary, never the post's text | every run, keep 60 |
| `stocks.json` | `{TSLA:{...}, SPCX:{...}}`, each `{name, exchange, close, prev_close, as_of, src, market_cap, market_cap_as_of, market_cap_src, note}`. No stored price history: the price charts are an embedded TradingView widget | each trading day |
| `tesla.json` | `{quarters:[{q:"2026-Q3", production, deliveries, storage_gwh, automotive_m, energy_m, services_m, revenue_m, net_income_m, operating_income_m, free_cash_flow_m, fsd_subs_m, connectors, src}], latest:[metric], rollouts:[rollout]}` | quarterly; rollouts on news |
| `spacex.json` | `{quarters:[{q, ai_m, connectivity_m, space_m, revenue_m, net_income_m, launches, starlink_subs_m, src}], latest:[metric], rollouts:[rollout], starship:[flight]}` | quarterly; flights as flown |
| `robotaxi.json` | `{cities:[city], fleet_history:[{date, cybercab, model_y, unlabeled, total, src}], fleet_note, metrics:[metric], safety:[metric], timeline:[{date,title,text,src}]}` | daily |
| `launches.json` | `{upcoming:[launch], recent:[launch], as_of, counts:{year, falcon_9, falcon_heavy, starship, total, failures, as_of, src}}` | daily |
| `filings.json` | array, newest first: `{company:"Tesla"\|"SpaceX", form, filed, title, summary, url}`, url on sec.gov | daily |
| `companies.json` | array: `{name, what, status, as_of, src, link}` for the other Musk companies | on news |
| `starship_fleet.json` | `{as_of, stages, vehicles:[vehicle]}`. The ship and booster page | daily |
| `falcon_fleet.json` | `{as_of, src, boosters:[{id, flights, landings, last_flight}]}`, active boosters only | daily |
| `launch_sites.json` | array of pads: `{id, name, site, lat, lon, vehicles, status, note, as_of, src}`; status is `active`, `idle` or `construction` | on news |
| `spacex_sites.json` | `{areas, places, pads}` for the SpaceX map. A place has `kind` (`launch`, `build`, `test`), `status` (`active`, `construction`, `planned`, `idle`) and `match`: the exact `location` texts in `starship_fleet.json` that belong there. `pads` says which `launch_sites.json` pads are in each area | on news |
| `launch_years.json` | `{years:{"2006":[12 monthly counts]}}` for closed years. Years held in `launch_history.json` are counted from its rows | once a year |
| `ai_rank.json` | How Grok ranks on Epoch AI's index: `models` (oldest first; every model that set its company's best score, plus every Grok), `arena` (Grok's best place on Agent Arena), `tests` (how many tests the score combines, at least). The page works out each day's ranking from `models` | daily |
| `ai_models.json` | Every general model from xAI (`SpaceX`), Anthropic, OpenAI, Google and DeepSeek, oldest first, for the release graph on the xAI page: `{as_of, checked, src, models:[{who, name, date, score, limited, src}]}`. `date` is the day people could first use the model. `score` is Epoch AI's index, or `null` until it has one; such a row needs its own `src`. `limited` marks a model the public cannot use. `as_of` is the date of Epoch's file, `checked` the last day the companies' release pages were read. Names must be unique | daily |
| `xai.json` | The xAI and Terafab page: `quarters` (computing in GW, spending and operating profit in millions), `users`, `models` (oldest first), `next`, `growth` (chips, power and cost of Colossus 2 by date, oldest first; rows dated after `as_of` show as expected), `sites` (the largest AI data centers, now and planned), `rivals` (price and share of users), `money` (the newest quarter's AI revenue split, which must add up to `ai_m` in `spacex.json`), `ahead` (what Musk says is next), `colossus`, `customers` (`monthly_m`, millions of dollars a month, feeds the rent counter), `power` and `story` (newest first), `terafab` (`facts`, `steps` with `done`), `views` (satellite photo pairs, never edited daily) | daily, on news |
| `optimus.json` | The Optimus page: `goal`, `glance` (the four figures under the header), `parts` (points on the photo, `at` is percent from left and top, never edited daily), `versions` (`look` is a photo key, `none` for the 2021 idea or `dark` for a version nobody has seen), `rates` (robots a year behind the drawing of one hour of work), `homes_m`, `steps` with `done` (finished ones first), `texas`, `compare` (Tesla against other makers), `future` (Musk's revenue guess, adds up to 100), `moved` (dates for the first showing of Generation 3), `missed`, `hard`, `videos` (`youtube` id or an X `post_url`), `story` (newest first) | on news |
| `launch_history.json` | `{as_of, src, columns, rows:[[date, vehicle, pad id, result, mission]]}`, oldest first, one row per SpaceX launch, dates in UTC. Feeds the calendar, the pace chart, the month chart and the launches per pad | add a row when a launch flies |
| `coverage_history.json` | GeoJSON, every robotaxi outline each city has had, oldest first: `{city, added, date_kind, area_sq_mi}`; date_kind is `announced` (Tesla gave the date) or `recorded` (a tracker first saw it then). Never edit by hand: `python3 tools/update_coverage.py data` writes it and `robotaxi_coverage.json` together, and keeps outlines the source later drops | daily |
| `promises.json` | `{as_of, items:[promise]}`. Musk's predictions and the companies' open plans, see below | daily |
| `robotaxi_coverage.json` | GeoJSON: one current outline per city | when an area changes |
| `robotaxi_miles.json` | `{miles, read_at, src, pace, pace_days, last_day, tesla_days:[[time, total]], tesla_avg:[[time, miles a day]], history:[[time, miles]]}`. `pace` is Tesla's 7-day average, as `minute, hour, day, week, month, year`; the page leads with it and it keeps the counter moving for up to 36 hours. `last_day` is the change between Tesla's last two daily totals, for reference. `tesla_days` and `tesla_avg` hold one entry for each daily total Tesla publishes, and the miles-per-minute graph is built from them | daily, 6 AM Central |
| `miles_past.json` | `{note, readings:[[date, miles, src]], paces:[[date, miles a day, src]]}`: `paces` starts the miles-per-minute graph; `readings` are counter readings reported before our own began. With the weekly totals in `safety_report.json` before them and `history` in `robotaxi_miles.json` after them, they make the miles graph, which grows by itself with each daily reading | never |
| `scale.json` | `{satellites:{active, starlink, as_of, src}, launches:{world, spacex, china, as_of, src}}`: working satellites in orbit, and orbital launch attempts worldwide this year. All numbers in one block come from the same source and date. Feeds "To scale" on the home page | weekly |
| `safety_report.json` | Tesla's safety report: miles by city and week, conditions, and results. City miles must add up to `total` | when Tesla updates it |
| `tesla_cities.json` | Tesla's own list of available and coming cities. Each available city must be running in `robotaxi.json` | daily |

`launch_history.json` must hold as many rows for the current year as `launches.json` `counts.total`. The validator checks this. On January 1, change `counts.year` and `launch_history.json` `as_of` together, with the new counts at 0.

## Writing for a glance
News titles are at most 48 characters and the text at most 90, in one or two short sentences. The home page headline title is at most 40 and its text at most 110. Leave out anything the title already says. The validator checks the news limits.

## Shapes
- metric: `{id, label, value, unit, display, as_of, src, note}`. `display` is what the page prints; `value` is the number behind it.
- rollout: `{name, status, text, as_of, src, photo}`; `photo` is an optional key from `img/photos.json`; status is `live`, `ramping`, `testing`, `planned` or `delayed`.
- fleet_history: `cybercab + model_y + unlabeled = total`. Vehicles registered with the Texas DMV, not vehicles operating.
- flight: `{n, date, booster, ship, launch, booster_result, ship_result, src}`; launch is `success`, `failure` or `planned`; results are `caught`, `splashdown`, `lost` (broke up or crashed on the way back), `none` (destroyed in flight, before it could try to come back) or `planned`. The chart of how each flight ended counts them.
- city: `{name, state, status, since, vehicles:["Cybercab","Model Y"], driver, note, as_of, src, lon, lat}`; `lon` and `lat` place the map pin; status is `driverless`, `safety-driver`, `live` (running, driver status not confirmed) or `announced`.
- launch: `{id, mission, vehicle, net, precision, site, status, note, src}`; precision is `time`, `day`, `month` or `quarter`. With `month` or `quarter`, `net` is the first day of that period, and the page prints only the period. status is `go`, `tbc`, `tbd`, `success`, `failure` or `partial`. When a launch flies, move it from `upcoming` to `recent`.
- vehicle: `{id, kind, stage, note, location, as_of, flights, src, url, post_url}`; `post_url` is optional, an X post (`https://x.com/name/status/123`) with a photo of that exact vehicle, shown as X's own embed; kind is `ship` or `booster`; stage is `building` (parts seen), `stacked` (fully assembled), `testing`, `recovered` (flown and got back) or `expended`. `url` is its page on Starship Desk. Keep the link, because the credit depends on it. Drop expended vehicles after about four flights.
- coverage feature: properties are `{city, area_sq_mi, as_of, shape:"outline", exact, src}`; `city` matches a name in `robotaxi.json`. `as_of` is the day the area took effect. `exact` is false when the outline was traced from Tesla's map image. Six outlines come from EwoutH's repository, which states no license; Landon chose to use them, with credit and a link on the page. Keep that credit.

- tesla quarter `models`: `{model_y, model_3, cybertruck, other}`, adding up to `deliveries`. Tesla reports 3 and Y together, so the split is an estimate from registrations. Leave `models` out until it can be sourced.

## Photos
`img/photos.json` lists every photo with its credit, license and source page. The daily agent does not add photos. A photo named `vehicle-<id>` in lower case, such as `vehicle-s44`, is shown for that ship or booster in place of the stand-in for its stage.

## Promises
Each item in `promises.json`: `{id, company, title, quote, said, target, target_text, state, stage, done, text, said_src:{name,url}, src:{name,url}, as_of}`.
- `state`: `open`, `on-time` (happened by `target`), `late` (happened after it) or `missed` (target passed and it has not happened, or it was dropped). `done` is the date it happened, else `null`.
- `stage` is for open items: `planned`, `testing`, `review` (awaiting approval), `construction` or `ramping`.
- `quote`: his exact words, one short sentence, or `null` for a plan he has not put a date on. Settled items need one, because the guessing card shows it.
- `target` is the last day of the period he named; `target_text` is how he put it ("2027", "Early 2027"). No date: `null` and "No date yet".
- `title` up to 60 characters. `text` up to 110: where it stands now, or what happened. It must not give the answer away in `title`.
- `said_src` is where he said it, `src` backs up `text`, `as_of` is the date of `src`.
- The page sorts, counts days left and flags passed targets by itself.
