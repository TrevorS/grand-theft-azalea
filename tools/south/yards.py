# Courts, fields and tracks; back-yard fences on the lot lines; who trades in which building
from frame import *
import pickle, shapely, collections, json, base64, math, os
from shapely import Polygon, LineString, Point, box

P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
C = pickle.load(open('cty.pkl', 'rb'))
Q = pickle.load(open('bk.pkl', 'rb'))
T0 = pickle.load(open('pave0.pkl', 'rb'))
B, K = Q['B'], Q['K']
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
uv = lambda g: shapely.transform(
    g, lambda a: np.stack([(a[:, 0] - sq.x) * c_ - (a[:, 1] - sq.y) * s_, (a[:, 0] - sq.x) * s_ + (a[:, 1] - sq.y) * c_], 1)
)
S = []
cnt = collections.Counter()
for n, t in W.values():
    m = [P[q] for q in n if q in P]
    if len(m) < 4:
        continue
    l, s = t.get('leisure'), t.get('sport', '')
    cl = n[0] == n[-1]
    sp = s.split(';')[0]
    if l == 'track' and (sp in ('running', 'athletics', '')):
        g = Polygon(m).buffer(0) if cl else LineString(m).buffer(4)
        if cl and g.area > 4000:
            g = g.difference(g.buffer(-8.6))
        S.append((g, 6))
        cnt['track'] += 1
        continue
    if not cl:
        continue
    g = Polygon(m).buffer(0)
    if l == 'pitch' or t.get('playground') == 'pitch':
        c = {
            'tennis': 8,
            'pickleball': 8,
            'american_football': 7,
            'soccer': 7,
            'football': 7,
            'baseball': 9,
            'softball': 9,
            'basketball': 10,
            'multi': 10,
            'roller_hockey': 11,
            'hockey': 11,
            'skateboard': 11,
            'roller_skating': 11,
            'volleyball': 12,
        }.get(sp, 8 if 550 < g.area < 720 else 10 if g.area < 450 else 7 if g.area > 4000 else None)
        if c:
            S.append((g, c))
            cnt[sp or '?', c] += 1
    elif l == 'playground' and g.area < 4000:
        S.append((g, 12))
        cnt['play'] += 1
    elif t.get('golf') == 'bunker':
        S.append((g, 12))
# HAND: the new Jenkins High field, traced from the 2025 aerial photo; not in OpenStreetMap yet
o_ = LineString([(2715, -4830), (2715, -4915)]).buffer(45, quad_segs=10)
i_ = o_.buffer(-8.6)
S.append((o_.difference(i_), 6))
S.append((i_.intersection(box(2600, -4826, 2800, -4700)), 6))
S.append((i_.intersection(box(2600, -5000, 2800, -4826.2)), 7))
S.append((box(2701, -4771, 2731, -4747), 8))
import json as _j

_j.dump(
    [
        [
            int(i)
            for i in np.nonzero(
                shapely.contains_xy(
                    shapely.union_all([g.buffer(-2) for g, c in S if c in (6, 7, 9)]), [o['x'] for o in B], [o['y'] for o in B]
                )
            )[0]
        ]
    ],
    open('gone.json', 'w'),
)
print(cnt)
pickle.dump(S, open('fields.pkl', 'wb'))
if 'fields' in __import__('sys').argv:
    raise SystemExit
O = collections.defaultdict(lambda: dict(sp=[], f=[]))


def key(x, y):
    return int((x - U0) // TS), int((V1 - y) // TS)


for g, c in S:
    for q in shapely.get_parts(g):
        if q.geom_type != 'Polygon' or q.area < 20:
            continue
        x, y = q.centroid.x, q.centroid.y
        if not (U0 < x < U1 and V0 < y < V1):
            continue
        i, j = key(x, y)
        ua, vb = U0 + i * TS, V1 - j * TS
        q = q.simplify(0.2)
        r = q.minimum_rotated_rectangle
        e = np.array(r.exterior.coords)[:4]
        a, b = e[1] - e[0], e[2] - e[1]
        if np.hypot(*a) < np.hypot(*b):
            a, b = b, a
        # shape, plus its own long axis so lines can be painted on it
        o = [
            c,
            round((r.centroid.x - ua) * 20),
            round((vb - r.centroid.y) * 20),
            round(math.atan2(a[1], a[0]) * 10000),
            round(np.hypot(*a) * 20),
            round(np.hypot(*b) * 20),
            1 + len(q.interiors),
        ]
        for r_ in [q.exterior, *q.interiors]:
            p = np.array(r_.coords)[:-1]
            p = np.round(np.c_[p[:, 0] - ua, vb - p[:, 1]] * 20).clip(-32000, 32000).astype(int)
            o += [len(p)] + p.ravel().tolist()
        O[i, j]['sp'] += o
pg = [
    uv(p[0])
    for p in C['parcel']
    if p[1]['Commercial_Cat'] == 'RES' and 180 < p[0].area < 4500 and p[0].geom_type in ('Polygon', 'MultiPolygon')
]
pg = [max(shapely.get_parts(g), key=lambda q: q.area) for g in pg]
T = shapely.STRtree(pg)
rng = np.random.default_rng(4)
pts = shapely.points([o['x'] for o in B], [o['y'] for o in B])
ow = {}
for a, b in T.query(pts, predicate='within').T:
    if K[a] == 0 and (b not in ow or B[a]['area'] > B[ow[b]]['area']):
        ow[b] = int(a)
km = 0
seen = set()
for b, a in ow.items():
    if rng.random() > 0.62:
        continue
    o = B[a]
    fr = int(Q['FR'][a])
    if not o['r']:
        continue
    sg = 1 if fr in (0, 2) else -1
    ax = 0 if fr < 2 else 1
    r = np.array([q[:4] for q in o['r']], float)
    fp = max(sg * q[ax] + q[2 + ax] for q in r)
    bk = max(-sg * q[ax] + q[2 + ax] for q in r)
    n = np.array([sg, 0.0]) if ax == 0 else np.array([0.0, sg])
    c, s = math.cos(o['th']), math.sin(o['th'])
    nn = np.array([n[0] * c - n[1] * s, n[0] * s + n[1] * c])
    tt = np.array([-nn[1], nn[0]])
    o0 = np.array([o['x'], o['y']])
    d = -bk + min(3, (fp + bk) * 0.3)
    h0 = o0 + nn * d
    half = Polygon([h0 + tt * 90, h0 - tt * 90, h0 - tt * 90 - nn * 120, h0 + tt * 90 - nn * 120])
    g = pg[b].buffer(-0.12)
    y = g.intersection(half)
    if y.is_empty or y.area < 40:
        continue
    i, j = key(o['x'], o['y'])
    if not (0 <= i < NX and 0 <= j < NY):
        continue
    bad = T0[i, j]['road'].buffer(1.2)
    ho = shapely.union_all([box(-1, -1, 1, 1)]) if 0 else Point(o0).buffer(0.1)
    e = y.exterior if y.geom_type == 'Polygon' else max(shapely.get_parts(y), key=lambda q: q.area).exterior
    body = shapely.union_all(
        [
            Polygon(
                [
                    o0 + [(q[0] + a_ * q[2]) * c - (q[1] + b_ * q[3]) * s, (q[0] + a_ * q[2]) * s + (q[1] + b_ * q[3]) * c]
                    for a_, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
            )
            for q in r
        ]
    ).buffer(0.05)
    l = e.difference(body).difference(bad).difference(T0[i, j]['ser'].buffer(0.3))
    ua, vb = U0 + i * TS, V1 - j * TS
    st = 0 if rng.random() < 0.78 else 1
    for q in shapely.get_parts(shapely.line_merge(l) if l.geom_type != 'LineString' else l):
        if q.geom_type != 'LineString' or q.length < 1.5:
            continue
        p = np.array(q.simplify(0.15).coords)
        for a_, b_ in zip(p, p[1:]):
            k = (round((a_[0] + b_[0]) / 1.6), round((a_[1] + b_[1]) / 1.6))
            if k in seen or np.hypot(*(b_ - a_)) < 0.8:
                continue
            seen.add(k)
            km += np.hypot(*(b_ - a_)) / 1000
            O[i, j]['f'] += [
                st,
                *np.round([(a_[0] - ua) * 20, (vb - a_[1]) * 20, (b_[0] - ua) * 20, (vb - b_[1]) * 20]).astype(int).tolist(),
            ]
print('fence km', km)
os.makedirs('yard', exist_ok=True)
t = 0
for i in range(NX):
    for j in range(NY):
        d = {k: b64(v, '<i2') for k, v in O[i, j].items() if v}
        s = json.dumps(d)
        t += len(s)
        open(f'yard/{i}_{j}.json', 'w').write(s)
print('MB', t / 1e6)
