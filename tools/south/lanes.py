# Fits every street to the surveyed pavement: center line, width at each point, lanes, where the junction mouths start, who stops, speed limit
from frame import *
import pickle, shapely, cv2, collections, json, base64, math
from shapely import LineString, Point

D = pickle.load(open('net.pkl', 'rb'))
E, N = D['E'], [tuple(p[:2]) for p in D['N']]
TL_ = pickle.load(open('pave0.pkl', 'rb'))
C = pickle.load(open('cty.pkl', 'rb'))
S = 4
MG = 40
ST = 0.25


def ras(g, x0, y0, n):
    M = np.zeros((n, n), 'u1')
    for q in shapely.get_parts(g):
        if q.geom_type == 'Polygon':
            cv2.fillPoly(
                M,
                [np.round((np.array(r.coords) - [x0, y0]) * S * 16 - 8).astype(np.int32) for r in [q.exterior, *q.interiors]],
                1,
                shift=4,
            )
    return M


def rays(pu, pv, nu, nv, mx=24):
    # distance to the curb on the right (nu,nv) and on the left
    i = np.clip((pu - U0) // TS, 0, NX - 1).astype(int)
    j = np.clip((V1 - pv) // TS, 0, NY - 1).astype(int)
    R = np.zeros(len(pu), 'f4')
    L = np.zeros(len(pu), 'f4')
    for a in range(NX):
        for b in range(NY):
            m = np.where((i == a) & (j == b))[0]
            if not len(m):
                continue
            x0, y0 = U0 + a * TS - MG, V1 - (b + 1) * TS - MG
            n = (TS + 2 * MG) * S
            M = ras(TL_[a, b]['road'], x0, y0, n)
            for o, s in ((R, 1), (L, -1)):
                al = np.ones(len(m), bool)
                for k in range(int(mx / ST)):
                    d = k * ST
                    x = ((pu[m] + nu[m] * d * s - x0) * S).astype(int).clip(0, n - 1)
                    y = ((pv[m] + nv[m] * d * s - y0) * S).astype(int).clip(0, n - 1)
                    al &= M[y, x] > 0
                    if not al.any():
                        break
                    o[m[al]] = d + ST / 2
    return L, R


deg = collections.Counter()
at = collections.defaultdict(list)
for q, e in enumerate(E):
    e['p'] = [tuple(p) for p in e['p']]
    deg[e['a']] += 1
    deg[e['z']] += 1
    at[e['a']].append((q, 0))
    at[e['z']].append((q, 1))


def stations(p, sp):
    l = LineString(p)
    n = max(2, int(np.ceil(l.length / sp)) + 1)
    s = np.linspace(0, l.length, n)
    q = np.array([l.interpolate(x).coords[0] for x in s])
    a = np.array([l.interpolate(max(0, x - 1.5)).coords[0] for x in s])
    b = np.array([l.interpolate(min(l.length, x + 1.5)).coords[0] for x in s])
    t = b - a
    t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
    return s, q, t


def measure(I, sp):
    A = [stations([p[:2] for p in E[q]['p']], sp) for q in I]
    k = np.cumsum([0] + [len(a[0]) for a in A])
    q = np.vstack([a[1] for a in A])
    t = np.vstack([a[2] for a in A])
    L, R = rays(q[:, 0], q[:, 1], t[:, 1], -t[:, 0])
    return [(A[z][0], A[z][1], A[z][2], L[k[z] : k[z + 1]], R[k[z] : k[z + 1]]) for z in range(len(I))]


I = [q for q, e in enumerate(E) if e['k'] >= 1 and not e['b']]
from scipy.ndimage import median_filter, gaussian_filter1d


def good(e, L, R):
    w = L + R
    return (np.minimum(L, R) > 0.6) & (w > 3.6) & (w < min(34, e['w'] * 1.9 + 3))


M = measure(I, 5.0)
sh = {}
nd = collections.defaultdict(list)
for q, (s, p, t, L, R) in zip(I, M):
    e = E[q]
    ok = good(e, L, R)
    if ok.mean() < 0.35:
        continue
    wm = np.median((L + R)[ok])
    ok &= (L + R) < wm * 1.45 + 1
    if ok.sum() < 2:
        continue
    d = np.interp(s, s[ok], ((R - L) / 2)[ok]).clip(-4, 4)
    d = median_filter(d, min(7, len(d) | 1), mode='nearest')
    d = gaussian_filter1d(d, 1.2, mode='nearest')
    sh[q] = (s, p, t, d)
    for z, k in ((e['a'], 0), (e['z'], -1)):
        nd[z].append((d[k] * t[k][1], -d[k] * t[k][0], wm * wm))
V = {}
for z, L in nd.items():
    if abs(N[z][1] - V1) < 0.5:
        continue
    a = np.array(L)
    if len(a) == 2 or deg[z] <= 2:
        V[z] = np.average(a[:, :2], axis=0, weights=a[:, 2])
    else:
        # at a junction: the point that lies on every street's own middle, least squares
        V[z] = np.average(a[:, :2], axis=0, weights=a[:, 2])
        T_ = [(sh[q][2][0 if w == 0 else -1], sh[q][3][0 if w == 0 else -1]) for q, w in at[z] if q in sh]
        G = np.array([[t[1], -t[0]] for t, _ in T_])
        h = np.array([d for _, d in T_])
        x, _, rk, sv = np.linalg.lstsq(np.vstack([G, np.eye(2) * 0.15]), np.append(h, [0, 0]), rcond=None)
        if np.hypot(*x) < 6:
            V[z] = x
print('nodes moved', len(V), 'median m', np.median([np.hypot(*v) for v in V.values()]))
for q, e in enumerate(E):
    va, vz = V.get(e['a'], np.zeros(2)), V.get(e['z'], np.zeros(2))
    e['oldn'] = len(e['p'])
    if q in sh:
        s, p, t, d = sh[q]
        l = s[-1]
        o = p + np.c_[t[:, 1], -t[:, 0]] * d[:, None]
        tp = min(12, l * 0.4)
        fa = np.clip(1 - s / tp, 0, 1)[:, None]
        fz = np.clip(1 - (l - s) / tp, 0, 1)[:, None]
        o = o * (1 - np.maximum(fa, fz)) + (p + va) * fa * (fa >= fz) + (p + vz) * fz * (fz > fa)
        o[0] = p[0] + va
        o[-1] = p[-1] + vz
        g = LineString(o).simplify(0.15)
        e['p'] = [(a, b, None) for a, b in g.coords]
    elif not e['b'] or 1:
        p = e['p']
        l = LineString([x[:2] for x in p])
        cum = np.append(0, np.cumsum([math.dist(a[:2], b[:2]) for a, b in zip(p, p[1:])]))
        T_ = max(cum[-1], 0.01)
        tp = min(25, T_ * 0.5)
        if not (va.any() or vz.any()):
            continue
        if len(p) == 2 and T_ > 50 and not e['b']:
            a, b = np.array(p[0][:2]), np.array(p[1][:2])
            p = [(*(a), None), (*(a + (b - a) * tp / T_), None), (*(b + (a - b) * tp / T_), None), (*b, None)]
            cum = np.array([0, tp, T_ - tp, T_])
        e['p'] = [
            (
                x[0] + va[0] * max(0, 1 - c / tp) + vz[0] * max(0, 1 - (T_ - c) / tp),
                x[1] + va[1] * max(0, 1 - c / tp) + vz[1] * max(0, 1 - (T_ - c) / tp),
                x[2],
            )
            for x, c in zip(p, cum)
        ]
for z, v in V.items():
    N[z] = (N[z][0] + v[0], N[z][1] + v[1])
# second look, from the new middle
M = measure(I, 1.0)
cnt = collections.Counter()
for q, (s, p, t, L, R) in zip(I, M):
    e = E[q]
    w = L + R
    ok = good(e, L, R)
    e['mo'] = [0, 0]
    e['st'] = None
    if ok.mean() < 0.35 or s[-1] < 3:
        cnt['short'] += 1
        e['mo'] = [min(9, s[-1] * 0.4) if deg[z] > 2 else 0 for z in (e['a'], e['z'])]
        continue
    mid = ok & (s > min(14, s[-1] * 0.3)) & (s < s[-1] - min(14, s[-1] * 0.3))
    wm = np.median(w[mid] if mid.sum() > 2 else w[ok])
    e['w'] = float(np.clip(wm, 4.4, 30))
    # the mouth: walking in from the end, the first place the curbs run parallel again
    for z, (n0, W_, OK) in enumerate(((e['a'], w, ok), (e['z'], w[::-1], ok[::-1]))):
        if deg[n0] < 3:
            continue
        r = len(W_)
        lim = min(r - 2, int(r * 0.48), 46)
        m = min(8, lim)
        for k in range(0, max(1, lim)):
            z6 = W_[k : k + 6]
            if OK[k : k + 6].all() and z6.max() - z6.min() < 1.0 and W_[k] < max(wm * 1.6, wm + 7.5):
                m = k
                break
        e['mo'][z] = float(m * s[-1] / (len(s) - 1))
    x = np.arange(len(s))
    ok2 = ok & (x >= e['mo'][0]) & (x <= len(s) - 1 - e['mo'][1])
    if ok2.sum() < 2:
        continue
    L2, R2 = np.interp(x, x[ok2], L[ok2]), np.interp(x, x[ok2], R[ok2])
    f = min(5, len(x) | 1)
    L2 = gaussian_filter1d(median_filter(L2, f, mode='nearest'), 1.5, mode='nearest')
    R2 = gaussian_filter1d(median_filter(R2, f, mode='nearest'), 1.5, mode='nearest')
    W2 = L2 + R2
    nl = np.zeros(len(x))
    if e['k'] >= 1.5 or e['w'] > 13:
        if e['o']:
            b = e['l'] or 1
            raw = (W2 - (2.8 if e['k'] >= 3 else 0.7)) / 3.5
        else:
            b = e['l'] or 2
            raw = (W2 - 0.7) / 3.45
        nl = np.round(raw)
        nl = np.where(abs(raw - b) < 0.85, b, nl)
        nl = np.maximum(nl, 1 if e['o'] else 2).clip(0, 8)
        if e['k'] < 2 and wm < 10.2 and not e['o']:
            nl[:] = 2
        k = min(21, len(nl) | 1)
        nl = median_filter(nl, k, mode='nearest')
    n = max(2, int(math.ceil(s[-1] / 8)) + 1)
    z = np.linspace(0, len(x) - 1, n)
    e['st'] = (np.interp(z, x, L2), np.interp(z, x, R2), nl[np.round(z).astype(int)])
    cnt['fit'] += 1
print(
    cnt,
    'widths',
    {k: np.round(np.percentile([e['w'] for e in E if e['k'] == k], [10, 50, 90]), 1).tolist() for k in (1, 1.5, 2, 3, 4)},
    'mouths',
    np.percentile([m for q in I for m in E[q].get('mo', [0]) if m > 0], [10, 50, 90]),
)
# who stops
sig = set(D['sig'])
st = [Point(p) for p in D['stop']]
sT = shapely.STRtree(st)


def out(q, z):
    p = [x[:2] for x in E[q]['p']]
    p = p if z == 0 else p[::-1]
    l = LineString(p)
    b = l.interpolate(min(12, l.length)).coords[0]
    d = np.subtract(b, p[0])
    return d / max(np.hypot(*d), 1e-6)


c2 = collections.Counter()
for e in E:
    e['ct'] = [0, 0]
for z, L in at.items():
    L = [(q, w) for q, w in L]
    big = [(q, w) for q, w in L if E[q]['k'] >= 1]
    if len(big) < 2 and not (len(big) == 1 and 0) or len(L) < 3:
        continue
    if z in sig:
        for q, w in big:
            E[q]['ct'][w] = 1
        continue
    if len(big) < 3:
        continue
    di = [out(q, w) for q, w in big]
    pr = [max([-(di[a] @ di[b]) for b in range(len(big)) if b != a] + [-1]) > 0.86 for a in range(len(big))]
    hc = [E[q]['k'] + min(E[q]['w'], 14) * 0.001 for q, w in big]
    mx = max(E[q]['k'] for q, w in big)
    for a, (q, w) in enumerate(big):
        if E[q]['k'] >= 3 or E[q]['b'] or E[q]['o'] and w == 0:
            continue
        tagged = len(sT.query(Point(N[z]).buffer(22), predicate='intersects')) and any(
            LineString([x[:2] for x in E[q]['p']]).distance(st[i]) < 4
            for i in sT.query(Point(N[z]).buffer(22), predicate='intersects')
        )
        if (
            tagged
            or E[q]['k'] < mx
            or len(big) == 3
            and not pr[a]
            or len(big) >= 4
            and E[q]['k'] == 1
            and abs(di[a][0]) > abs(di[a][1])
        ):
            E[q]['ct'][w] = 2
            c2['stop'] += 1
# speed limits from the county's center lines
uv = lambda g: shapely.transform(
    g, lambda a: np.stack([(a[:, 0] - sq.x) * c_ - (a[:, 1] - sq.y) * s_, (a[:, 0] - sq.x) * s_ + (a[:, 1] - sq.y) * c_], 1)
)
rg = [uv(r[0]) for r in C['road']]
rT = shapely.STRtree(rg)
AB = dict(
    ST='STREET',
    RD='ROAD',
    AVE='AVENUE',
    DR='DRIVE',
    BLVD='BOULEVARD',
    LN='LANE',
    CT='COURT',
    CIR='CIRCLE',
    PKWY='PARKWAY',
    E='EAST',
    W='WEST',
    N='NORTH',
    S='SOUTH',
)
nm = lambda s: ' '.join(AB.get(w, w) for w in (s or '').upper().replace('.', '').split())
rn = [nm(r[1]['FULLNAME']) for r in C['road']]
for e in E:
    e['mph'] = 0
    if e['k'] < 1:
        continue
    m = LineString([p[:2] for p in e['p']]).interpolate(0.5, normalized=True)
    c = [i for i in rT.query(m.buffer(18)) if rg[i].distance(m) < 18]
    s = [i for i in c if rn[i] == nm(e['n'])] or (c if not e['n'] else [])
    if s:
        e['mph'] = int(C['road'][min(s, key=lambda i: rg[i].distance(m))][1]['SpeedLimit'] or 0)
print(c2, 'speed', collections.Counter(e['mph'] for e in E if e['k'] >= 1).most_common(12))
D['N'] = N
pickle.dump(D, open('net2.pkl', 'wb'))
# write: the old file with new shapes, plus the measurements
O = '../repo/data/so/net.json'
J = json.load(open(O))
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
ni = {n: i for i, n in enumerate(J['names'])}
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
cn = []
LL_ = []
RR_ = []
NL_ = []
mo = []
ct = []
mp = []
nq = np.round(np.array(N) * 20).astype(int)
for e in E:
    q = np.round(np.array([p[:2] for p in e['p']]) * 20).astype(int)
    q[0] = nq[e['a']] if not e['b'] else q[0]
    d = np.vstack([q[:1] * 0, np.diff(q, axis=0)])
    assert abs(d).max() < 32000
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
            round(min(25.5, e['w']) * 10),
        ]
    )
    pts += d.ravel().tolist()
    if e['b']:
        hs += [round(p[2] * 100) for p in e['p']]
    s = e.get('st')
    cn.append(len(s[0]) if s else 0)
    if s:
        LL_ += np.round(s[0] * 10).clip(0, 255).tolist()
        RR_ += np.round(s[1] * 10).clip(0, 255).tolist()
        NL_ += s[2].tolist()
    mo += [round(min(127, x) * 2) for x in e.get('mo', [0, 0])]
    ct.append(e['ct'][0] | e['ct'][1] << 2)
    mp.append(e['mph'])
em = np.array(em)
J.update(
    n=b64(nq, '<i4'),
    e=b64(em[:, :5], '<i4'),
    w=b64(em[:, 5], 'u1'),
    p=b64(pts, '<i2'),
    h=b64(hs, '<i2'),
    cn=b64(cn, '<u2'),
    L=b64(LL_, 'u1'),
    R=b64(RR_, 'u1'),
    nl=b64(NL_, 'u1'),
    mo=b64(mo, 'u1'),
    ct=b64(ct, 'u1'),
    mph=b64(mp, 'u1'),
)
json.dump(J, open('net_new.json', 'w'), separators=(',', ':'))
import os

print('MB', os.path.getsize('net_new.json') / 1e6)
