"""Rebuild the two robotaxi outline files from github.com/EwoutH/robotaxi_stats.
  python3 tools/update_coverage.py data
robotaxi_coverage.json holds the current outline of each city. coverage_history.json holds every outline a city has had,
oldest first, so the map can show when each part was added. An outline already in coverage_history.json stays there even if
the source later drops it, so every city keeps its full growth. Writes nothing if the download looks wrong."""
import datetime, json, os, sys, urllib.request
URL = 'https://raw.githubusercontent.com/EwoutH/robotaxi_stats/main/areas/tesla/tesla_service_areas.geojson'
NAMES = {'Bay Area': 'San Francisco Bay Area'}
SAME = .975  # Two outlines that overlap this much are one area drawn twice, not an expansion.


def simplify(p, e):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = (dx * dx + dy * dy) ** .5; far = at = 0
    for i in range(1, len(p) - 1):
        d = abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / L if L else ((p[i][0] - a[0]) ** 2 + (p[i][1] - a[1]) ** 2) ** .5
        if d > far: far, at = d, i
    return simplify(p[:at + 1], e)[:-1] + simplify(p[at:], e) if far > e else [a, b]


def ring(r, e=.0004):
    r = [c[:2] for c in r]; h = len(r) // 2
    return [[round(x, 5), round(y, 5)] for x, y in simplify(r[:h + 1], e)[:-1] + simplify(r[h:], e)]


def shape(g):
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    polys = [[q for q in map(ring, x) if len(q) > 3] for x in polys]; polys = [x for x in polys if x]
    return {'type': 'Polygon', 'coordinates': polys[0]} if len(polys) == 1 else {'type': 'MultiPolygon', 'coordinates': polys}


def box(f):
    g = f['geometry']; pts = [c for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']) for c in p[0]]
    xs, ys = zip(*pts); return min(xs), min(ys), max(xs), max(ys)


def same(a, b, days_apart):
    """The same outline dated differently: nearly equal size and extent, and close enough in time."""
    p, q = a['properties'], b['properties']; days = datetime.date.fromisoformat(p['added']) - datetime.date.fromisoformat(q['added'])
    return abs(days.days) <= days_apart and abs(p['area_sq_mi'] - q['area_sq_mi']) <= .025 * q['area_sq_mi'] and all(abs(x - y) < .01 for x, y in zip(box(a), box(b)))


def keep_old(stored, past, repeats):
    """Add stored outlines the source no longer lists. One newer than the source's newest was withdrawn, so it goes."""
    kept = []
    for old in stored:
        p = old['properties']; mine = [f for f in past if f['properties']['city'] == p['city']]
        if any(f['properties']['added'] == p['added'] for f in mine): continue
        if mine and p['added'] > mine[-1]['properties']['added']: print('Withdrawn by the source:', p); continue
        twin = next((f for f in mine if same(old, f, 9999 if (p['city'], f['properties']['added']) in repeats else 31)), None)
        if twin is None: kept.append(old); print('Kept from our own record:', p)
        elif (p['city'], twin['properties']['added']) in repeats: twin['properties'].update(added=p['added'], date_kind=p['date_kind'])
        else: print('Date corrected by the source:', p, 'now', twin['properties']['added'])
    source_name = {v: k for k, v in NAMES.items()}
    return sorted(past + kept, key=lambda f: (source_name.get(f['properties']['city'], f['properties']['city']), f['properties']['added']))


def main(folder):
    sys.setrecursionlimit(10000)
    now, past, repeats = [], [], set()
    for f in sorted(json.load(urllib.request.urlopen(URL, timeout=30))['features'], key=lambda f: (f['properties']['city'], f['properties']['valid_from'])):
        p, city, area, g = f['properties'], NAMES.get(f['properties']['city'], f['properties']['city']), round(f['properties']['area_mi2'], 1), shape(f['geometry'])
        exact = p['source'] == 'robotaxi_tracker'
        if not p.get('valid_to'):
            now.append({'type': 'Feature', 'properties': {'city': city, 'area_sq_mi': area, 'as_of': p['valid_from'], 'shape': 'outline', 'exact': exact, 'src': 'rt-areas' if exact else 'ewouth-areas'}, 'geometry': g})
        if past and past[-1]['properties']['city'] == city and (p.get('iou_prev') or 0) >= SAME:
            past[-1]['geometry'] = g; past[-1]['properties']['area_sq_mi'] = area
        else:
            if (p.get('iou_prev') or 0) >= SAME: repeats.add((city, p['valid_from']))
            past.append({'type': 'Feature', 'properties': {'city': city, 'added': p['valid_from'], 'date_kind': 'announced' if p['date_kind'] == 'announced' else 'recorded', 'area_sq_mi': area}, 'geometry': g})
    cities = [x['properties']['city'] for x in now]
    if len(now) < 9 or len(set(cities)) != len(cities) or set(cities) != {x['properties']['city'] for x in past}: sys.exit(f'Expected one current outline for each of 9 or more cities, got {cities}. Nothing written.')
    path = os.path.join(folder, 'coverage_history.json')
    if os.path.exists(path):
        with open(path) as f: past = keep_old(json.load(f)['features'], past, repeats)
    for name, a in (('robotaxi_coverage', now), ('coverage_history', past)):
        with open(os.path.join(folder, name + '.json'), 'w') as out: json.dump({'type': 'FeatureCollection', 'features': a}, out)
    for x in past: print(x['properties'])


main(sys.argv[1])
