"""Joins street segments into a routable network with heights, lanes and signals."""

# drivable street network for the whole south side, from OpenStreetMap; bridge decks from the laser survey
from frame import *
import pickle, json, base64, shapely, collections
from shapely.geometry import Polygon, LineString, box

P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
L = np.load('las.npz')
g2, d2 = L['g'], L['d']
DR = {
    'motorway': 4,
    'motorway_link': 3,
    'trunk': 3,
    'trunk_link': 2,
    'primary': 2,
    'primary_link': 2,
    'secondary': 2,
    'secondary_link': 2,
    'tertiary': 1.5,
    'tertiary_link': 1.5,
    'residential': 1,
    'unclassified': 1,
    'living_street': 1,
    'service': 0,
}
print(collections.Counter(t.get('highway') for n, t in W.values() if 'highway' in t).most_common(40))
print(collections.Counter(t.get('service') for n, t in W.values() if t.get('highway') == 'service').most_common(12))
print(collections.Counter(t.get('footway') for n, t in W.values() if t.get('highway') == 'footway').most_common(8))
mil = [
    Polygon([P[q] for q in n]).buffer(0)
    for n, t in W.values()
    if (t.get('landuse') == 'military' or t.get('military') in ('base', 'airfield')) and len(n) > 3 and all(q in P for q in n)
]
for i, (m, t) in R.items():
    if t.get('landuse') == 'military' or t.get('military'):
        ls = [LineString([P[q] for q in W[r][0] if q in P]) for ty, r, ro in m if ty == 'way' and r in W and len(W[r][0]) > 1]
        mil += list(shapely.polygonize([shapely.union_all(ls)]).geoms) if ls else []
        print('mil', t.get('name'))
MIL = shapely.union_all(mil) if mil else Polygon()
print('military km2', MIL.area / 1e6, MIL.bounds)
AREA = box(U0 + 8, V0 + 8, U1 - 8, V1 + 260)
ways = []
for k, (n, t) in W.items():
    h = t.get('highway')
    if (
        h not in DR
        or t.get('area') == 'yes'
        or t.get('access') in ('no', 'private')
        and h != 'residential'
        or t.get('service') in ('driveway', 'drive-through', 'emergency_access')
    ):
        continue
    n = [q for q in n if q in P]
    if len(n) < 2:
        continue
    ways.append((n, t, h))
use = collections.Counter()
for n, t, h in ways:
    for i, q in enumerate(n):
        use[q] += 2 if i in (0, len(n) - 1) else 1
sigs = {k for k, t in NT.items() if t.get('highway') == 'traffic_signals'}
stops = {k: t for k, t in NT.items() if t.get('highway') == 'stop'}


def num(x, d):
    try:
        return float(str(x).split(';')[0])
    except:
        return d


E = []
nid = {}
N = []


def node(q):
    if q not in nid:
        nid[q] = len(N)
        N.append(P[q])
    return nid[q]


mp = shapely.prepare(MIL)
for n, t, h in ways:
    ow = t.get('oneway') in ('yes', '1', '-1') or h == 'motorway' or t.get('junction') == 'roundabout'
    if t.get('oneway') == '-1':
        n = n[::-1]
    k = DR[h]
    ln = num(t.get('lanes'), 0)
    if h in ('motorway', 'trunk') and k >= 3 and ow:
        ln = ln or 2
        w = ln * 3.65 + (4.2 if h == 'motorway' else 2.4)
    elif h.endswith('_link'):
        ln = ln or 1
        w = max(5.2, ln * 3.6 + 1.6)
    elif k >= 2:
        ln = ln or (2 if ow else 4 if h == 'primary' else 2)
        w = ln * 3.45 + 0.9
    elif k == 1.5:
        ln = ln or 2
        w = ln * 3.4 + 0.8
    elif k == 1:
        ln = ln or 2
        w = min(max(num(t.get('width'), 7.2), 5.4), 11) if not ow else 6.2
    else:
        ln = 1 if ow else 2
        w = 5.6 if t.get('service') not in ('parking_aisle', 'alley') else 5.2 if t.get('service') == 'parking_aisle' else 3.8
    br = 1 if t.get('bridge') not in (None, 'no') else 0
    a = 0
    for i in range(1, len(n)):
        if i == len(n) - 1 or use[n[i]] > 1:
            q = n[a : i + 1]
            a = i
            p = [P[x] for x in q]
            l = LineString(p)
            if l.length < 0.5 or not AREA.intersects(l):
                continue
            if l.bounds[3] > V1:
                if l.bounds[1] >= V1 - 1:
                    continue
                # stop on the seam with the map to the north
                ys = [r[1] for r in p]
                if ys[0] > V1 and ys[-1] > V1:
                    continue
                rev = ys[0] > V1
                pp = p[::-1] if rev else p
                qq = q[::-1] if rev else q
                np_, nq = [pp[0]], [qq[0]]
                for z in range(1, len(pp)):
                    if pp[z][1] > V1:
                        f = (V1 - pp[z - 1][1]) / (pp[z][1] - pp[z - 1][1])
                        c0 = (round(pp[z - 1][0] + f * (pp[z][0] - pp[z - 1][0]), 2), float(V1))
                        cid = 'c%s_%d' % (qq[z], len(E))
                        P[cid] = c0
                        np_.append(c0)
                        nq.append(cid)
                        break
                    np_.append(pp[z])
                    nq.append(qq[z])
                p, q = (np_[::-1], nq[::-1]) if rev else (np_, nq)
                l = LineString(p)
                if l.length < 3:
                    continue
            m = l.interpolate(0.5, normalized=True)
            if MIL.contains(m) and h in ('service', 'residential', 'unclassified', 'tertiary'):
                continue
            E.append(dict(q=q, p=p, n=t.get('name', ''), k=k, w=w, o=int(ow), l=int(ln), b=br, h=h, sv=t.get('service', '')))
# keep the part you can reach by road
import networkx as nx

G = nx.Graph()
for e in E:
    G.add_edge(e['q'][0], e['q'][-1])
cc = max(nx.connected_components(G), key=len)
print('edges', len(E), 'reachable', sum(e['q'][0] in cc for e in E))
E = [e for e in E if e['q'][0] in cc]
# merge chains of the same street through nodes of degree two
deg = collections.Counter()
for e in E:
    deg[e['q'][0]] += 1
    deg[e['q'][-1]] += 1
at = collections.defaultdict(list)
for i, e in enumerate(E):
    at[e['q'][0]].append(i)
    at[e['q'][-1]].append(i)
dead = set()
for q in list(at):
    I = [i for i in at[q] if i not in dead]
    if deg[q] != 2 or len(I) != 2 or q in sigs:
        continue
    a, b = E[I[0]], E[I[1]]
    if any(a[z] != b[z] for z in ('n', 'k', 'w', 'o', 'l', 'b')):
        continue
    if a['q'][-1] == q and b['q'][0] == q:
        pass
    elif b['q'][-1] == q and a['q'][0] == q:
        a, b = b, a
        I = I[::-1]
    elif a['o']:
        continue
    elif a['q'][-1] == q and b['q'][-1] == q:
        b['q'] = b['q'][::-1]
        b['p'] = b['p'][::-1]
    elif a['q'][0] == q and b['q'][0] == q:
        a['q'] = a['q'][::-1]
        a['p'] = a['p'][::-1]
    if a['q'][0] == b['q'][-1]:
        continue
    a['q'] += b['q'][1:]
    a['p'] = a['p'] + b['p'][1:]
    dead.add(I[1])
    at[b['q'][-1]].append(I[0])
E = [e for i, e in enumerate(E) if i not in dead]


def samp(A, p, r=3):
    x = (np.array(p) - [U0, V0]) / 2
    o = []
    for a, b in x:
        i, j = int(a), int(b)
        s = A[max(0, j - r) : j + r + 1, max(0, i - r) : i + r + 1]
        s = s[np.isfinite(s)]
        o.append(np.median(s) if len(s) > 1 else np.nan)
    return np.array(o)


from scipy.ndimage import median_filter, gaussian_filter1d

nb = 0
hN = {}
for e in E:
    l = LineString(e['p'])
    tol = 0.12 if e['k'] >= 1 else 0.25
    if e['b']:
        s = np.arange(0, l.length, 6.0)
        s = np.append(s[:-1] if len(s) > 1 and l.length - s[-1] < 2 else s, l.length)
        p = [l.interpolate(x).coords[0] for x in s]
        h = samp(d2, p, 2)
        gd = samp(g2, p, 2)
        ok = np.isfinite(h)
        h = np.where(ok, h, np.nan)
        if ok.sum() < 2:
            h = np.interp(s, [0, l.length], [samp(g2, [p[0]], 4)[0], samp(g2, [p[-1]], 4)[0]])
        else:
            h = np.interp(s, s[ok], h[ok])
            if len(h) > 5:
                h = median_filter(h, 5, mode='nearest')
                h = gaussian_filter1d(h, 1.5, mode='nearest')
        e['p'] = [(a, b, float(z)) for (a, b), z in zip(p, h)]
        nb += 1
    else:
        e['p'] = [(a, b, None) for a, b in l.simplify(tol).coords]
# where a bridge meets the road on the ground, take the ground's height; between two bridge pieces, share one
bs = collections.defaultdict(list)
for e in E:
    if e['b']:
        bs[e['q'][0]].append((e, 0))
        bs[e['q'][-1]].append((e, -1))
gnd = collections.defaultdict(int)
for e in E:
    if not e['b']:
        gnd[e['q'][0]] += 1
        gnd[e['q'][-1]] += 1
for q, L_ in bs.items():
    z = np.mean([e['p'][i][2] for e, i in L_])
    if gnd[q]:
        gz = samp(g2, [P[q]], 3)[0]
        z = gz if np.isfinite(gz) and abs(gz - z) < 2.5 else z
    for e, i in L_:
        d = z - e['p'][i][2]
        pp = e['p']
        n = len(pp)
        sgn = range(n) if i == 0 else range(n - 1, -1, -1)
        for c, j in enumerate(sgn):
            f = max(0, 1 - c / 6)
            pp[j] = (pp[j][0], pp[j][1], pp[j][2] + d * f)
            if f == 0:
                break
print(
    'bridges',
    nb,
    [
        (e['n'], round(max(p[2] for p in e['p']), 1), round(LineString([p[:2] for p in e['p']]).length))
        for e in E
        if e['b'] and e['k'] >= 2
    ][:40],
)
CUT = []
nid.clear()
N.clear()
for e in E:
    e['a'] = node(e['q'][0])
    e['z'] = node(e['q'][-1])
print(
    'nodes',
    len(N),
    'edges',
    len(E),
    'pts',
    sum(len(e['p']) for e in E),
    'km',
    sum(LineString([p[:2] for p in e['p']]).length for e in E) / 1000,
    collections.Counter(e['h'] for e in E),
)
pickle.dump(
    dict(E=E, N=N, nid=nid, sig=[nid[q] for q in sigs if q in nid], stop=[P[q] for q in stops], MIL=MIL), open('net.pkl', 'wb')
)

O = OUT + '/net.json'
nm = sorted({e['n'] for e in E})
ni = {n: i for i, n in enumerate(nm)}
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
hc = [
    'service',
    'residential',
    'unclassified',
    'living_street',
    'tertiary',
    'tertiary_link',
    'secondary',
    'secondary_link',
    'primary',
    'primary_link',
    'trunk',
    'trunk_link',
    'motorway',
    'motorway_link',
]
pts = []
hs = []
em = []
for e in E:
    q = np.round(np.array([p[:2] for p in e['p']]) * 20).astype(int)
    d = np.vstack([q[:1] * 0, np.diff(q, axis=0)])
    if abs(d).max() > 32000:
        raise SystemExit('long step')
    em.append(
        [
            e['a'],
            e['z'],
            len(q),
            ni[e['n']],
            hc.index(e['h'])
            | e['o'] << 4
            | min(7, e['l']) << 5
            | e['b'] << 8
            | (1 if e['sv'] == 'parking_aisle' else 2 if e['sv'] == 'alley' else 0) << 9,
            round(e['w'] * 10),
        ]
    )
    pts += d.ravel().tolist()
    # start from the edge's own first point, which can differ from the shared node by a few cm
    if e['b']:
        hs += [round(p[2] * 100) for p in e['p']]
em = np.array(em)
cut = [[nid[q], 1] for q in nid if str(q).startswith('c')]
json.dump(
    dict(
        names=nm,
        n=b64(np.round(np.array(N) * 20), '<i4'),
        e=b64(em[:, :5].astype('<i4'), '<i4'),
        w=b64(em[:, 5], 'u1'),
        p=b64(pts, '<i2'),
        h=b64(hs, '<i2'),
        sig=[nid[q] for q in sigs if q in nid],
        stop=[[round(P[q][0], 1), round(P[q][1], 1)] for q in stops],
        cut=[c[0] for c in cut],
    ),
    open(O, 'w'),
    separators=(',', ':'),
)
import os

print(
    'net',
    os.path.getsize(O) / 1e6,
    'cuts',
    len(cut),
    'sig',
    len([q for q in sigs if q in nid]),
    'main-map cuts',
    sorted(round(N[c[0]][0]) for c in cut if abs(N[c[0]][0]) < 360),
)
