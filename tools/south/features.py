# docks, rails, power lines, tanks, pools, fences and bleachers from OpenStreetMap, sorted into tiles
from frame import *
import pickle, json, collections, shapely, cv2, os
import shapely.ops
from shapely.geometry import LineString, Polygon, Point

P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
D = pickle.load(open('net.pkl', 'rb'))
MIL = D['MIL']
shapely.prepare(MIL)
G = np.load('ground2.npy')
chm = np.load('chm.npy')
X = collections.defaultdict(lambda: collections.defaultdict(list))
cnt = collections.Counter()


def put(k, u, v, val):
    i, j = int((u - U0) // TS), int((V1 - v) // TS)
    if 0 <= i < NX and 0 <= j < NY and not MIL.contains(Point(u, v)):
        X[i, j][k].append(val)
        cnt[k] += 1


def rel(p, u, v):
    i, j = int((u - U0) // TS), int((V1 - v) // TS)
    return [round(z) for q in p for z in ((q[0] - U0 - i * TS) * 10, (V1 - j * TS - q[1]) * 10)]


for w, (n, t) in W.items():
    p = [P[q] for q in n if q in P]
    if len(p) < 2:
        continue
    c = np.mean(p, 0)
    if t.get('man_made') == 'pier':
        if n[0] == n[-1] and len(p) > 3:
            a = Polygon(p).buffer(0)
            if a.area < 3:
                continue
            b = np.array(a.minimum_rotated_rectangle.exterior.coords)[:4]
            l0, l1 = np.hypot(*(b[1] - b[0])), np.hypot(*(b[2] - b[1]))
            if a.area / max(l0 * l1, 0.1) > 0.6:
                m0, m1 = ((b[0] + b[3]) / 2, (b[1] + b[2]) / 2) if l0 > l1 else ((b[0] + b[1]) / 2, (b[2] + b[3]) / 2)
                put('d', *c, [round(min(l0, l1) * 10)] + rel([m0, m1], *c))
        else:
            q = list(LineString(p).simplify(0.25).coords)
            wd = min(
                4, float(t.get('width', '1.6').split()[0]) if t.get('width', '1.6').split()[0].replace('.', '').isdigit() else 1.6
            )
            put('d', *c, [round(wd * 10)] + rel(q, *c))
    elif t.get('railway') == 'rail':
        q = LineString(p).simplify(0.1)
        n_ = max(1, int(np.ceil(q.length / 300)))
        for i in range(n_):
            s = shapely.ops.substring(q, i / n_, (i + 1) / n_, normalized=True) if n_ > 1 else q
            m = s.interpolate(0.5, normalized=True)
            put('r', m.x, m.y, rel(s.coords, m.x, m.y))
    elif t.get('power') == 'line':
        for a, b in zip(n[:-1], n[1:]):
            if a in P and b in P and NT.get(a, {}).get('power') == 'tower' or NT.get(b, {}).get('power') == 'tower':
                m = (np.array(P[a]) + P[b]) / 2
                put('L', *m, rel([P[a], P[b]], *m))
    elif t.get('man_made') in ('water_tower', 'storage_tank'):
        a = Polygon(p).buffer(0) if len(p) > 3 else None
        if a is None:
            continue
        c = a.centroid
        if not (U0 + 9 < c.x < U1 - 9 and V0 + 9 < c.y < V1 - 9):
            continue
        r = np.sqrt(a.area / np.pi)
        hh = chm[int(c.y - V0) - 2 : int(c.y - V0) + 3, int(c.x - U0) - 2 : int(c.x - U0) + 3]
        gl = 'Globe' in t.get('name', '')
        print(t.get('name'), t.get('man_made'), round(c.x), round(c.y), 'r', round(r, 1), 'h', hh.max())
        put(
            'W' if t['man_made'] == 'water_tower' or hh.max() > 25 else 'G' if gl else 'S',
            c.x,
            c.y,
            rel([(c.x, c.y)], c.x, c.y) + [round(r * 10), round(float(hh.max()) * 10)],
        )
    elif t.get('leisure') == 'swimming_pool' and len(p) > 3:
        q = list(LineString(p).simplify(0.25).coords)[:-1]
        put('p', *c, rel(q, *c))
    elif t.get('barrier') in ('fence', 'wall') and t.get('barrier'):
        q = LineString(p).simplify(0.3)
        put('f' if t['barrier'] == 'fence' else 'w', *c, rel(q.coords, *c))
    elif t.get('leisure') == 'bleachers' and len(p) > 3:
        b = np.array(Polygon(p).minimum_rotated_rectangle.exterior.coords)[:4]
        put('b', *c, rel(b, *c))
import math

at = collections.defaultdict(list)
for n, t in W.values():
    if t.get('power') == 'line':
        for i, q in enumerate(n):
            if q in P:
                at[q] += [n[j] for j in (i - 1, i + 1) if 0 <= j < len(n) and n[j] in P]
for q, t in NT.items():
    if q not in P:
        continue
    p = P[q]
    if t.get('power') == 'tower' and at[q]:
        a = np.array(P[at[q][0]]) - P[at[q][-1]] if len(at[q]) > 1 else np.array(P[at[q][0]]) - p
        put('T', *p, rel([p], *p) + [round(math.degrees(math.atan2(a[1], a[0])))])
    elif t.get('man_made') == 'water_tower':
        j, i = int(p[1] - V0), int(p[0] - U0)
        h = chm[max(0, j - 4) : j + 5, max(0, i - 4) : i + 5].max() if 0 < j < TS * NY and 0 < i < TS * NX else 0
        print('wt node', p, h)
        put('W', *p, rel([p], *p) + [70, round(float(max(h, 30)) * 10)])
    elif t.get('highway') == 'bus_stop':
        put('u', *p, rel([p], *p))
print(cnt)
for (i, j), d in X.items():
    f = f'../nb/out/so/{i}_{j}.json'
    J = json.load(open(f))
    J['x'] = d
    s = json.dumps(J, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w').write(s)
    open(f'../block/data/so/{i}_{j}.json', 'w').write(s)
