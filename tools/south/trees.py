"""Finds tree crowns in the laser canopy."""

from frame import *
import pickle, shapely, cv2, numba as nb, time

chm = np.load('chm.npy')
B = pickle.load(open('bld.pkl', 'rb'))
D = pickle.load(open('net.pkl', 'rb'))
H, W = chm.shape
T = np.load('las.npz')['tcl']
M = np.zeros((H, W), 'u1')
for o in B:
    C, S = np.cos(o['th']), np.sin(o['th'])
    for r in ([[a[0], a[1], a[2] + 0.8, a[3] + 0.8] for a in o['r']] if o['poly'] is None else []):
        q = np.array([[r[0] + a * r[2], r[1] + b * r[3]] for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        cv2.fillPoly(
            M,
            [
                np.round(np.c_[o['x'] + q[:, 0] * C - q[:, 1] * S - U0, o['y'] + q[:, 0] * S + q[:, 1] * C - V0] - 0.5).astype(
                    np.int32
                )
            ],
            1,
        )
    if o['poly'] is not None:
        cv2.fillPoly(M, [np.round(o['poly'] + [o['x'] - U0, o['y'] - V0] - 0.5).astype(np.int32)], 1)
np.save('bmask.npy', M)
c = np.where((T == 17), 0, chm)
c = np.where((M > 0) & (c < 11), 0, np.clip(c, 0, 42)).astype('f4')
sm = cv2.GaussianBlur(c, (0, 0), 1.3)


@nb.njit
def tops(s, out):
    h, w = s.shape
    n = 0
    for i in range(6, h - 6):
        for j in range(6, w - 6):
            z = s[i, j]
            if z < 2.6:
                continue
            r = min(5, max(2, int(1.7 + 0.12 * z)))
            ok = True
            for a in range(-r, r + 1):
                for b in range(-r, r + 1):
                    if a * a + b * b <= r * r and (
                        s[i + a, j + b] > z or (s[i + a, j + b] == z and (a > 0 or (a == 0 and b > 0)))
                    ):
                        ok = False
                        break
                if not ok:
                    break
            if ok and n < len(out):
                out[n, 0] = j
                out[n, 1] = i
                n += 1
    return n


O = np.zeros((3000000, 2), np.int32)
n = tops(sm, O)
O = O[:n]
z = np.array([c[max(0, i - 1) : i + 2, max(0, j - 1) : j + 2].max() for j, i in O])
print('tops', n)
p = O + np.array([U0 + 0.5, V0 + 0.5])
from scipy.spatial import cKDTree

k = cKDTree(p)
d, _ = k.query(p, 4)
r = np.clip(d[:, 1:].mean(1) * 0.58, 1.3, 6.2)
r = np.minimum(r, z * 0.55 + 0.6)
rng = np.random.default_rng(3)
# photograph: how bright and how red each crown is
col = np.zeros(n, 'u1')
nir = np.zeros(n)
ti = ((p[:, 0] - U0) // TS).astype(int)
tj = ((V1 - p[:, 1]) // TS).astype(int)
for i in range(NX):
    for j in range(NY):
        m = np.where((ti == i) & (tj == j))[0]
        im = np.load(f'naip/{i}_{j}.npy').astype('f4')
        im = cv2.blur(im, (3, 3))
        x = (p[m, 0] - U0 - i * TS).astype(int).clip(0, 1023)
        y = (V1 - j * TS - p[m, 1]).astype(int).clip(0, 1023)
        q = im[y, x]
        col[m] = np.clip(q[:, 1] * 1.0, 0, 255)
        nir[m] = (q[:, 3] - q[:, 0]) / (q[:, 3] + q[:, 0] + 1)
keep = nir > 0.02
print('green', keep.mean())
# trunks do not stand in the road
rd = []
vic = []
for e in D['E']:
    l = shapely.LineString([a[:2] for a in e['p']])
    if e['n'].endswith('Victory Drive'):
        vic.append(l)
    if e['k'] >= 1:
        rd.append((l, e['w'] / 2 + 1.1, e['b']))
ls = np.array([a[0] for a in rd])
wd = np.array([a[1] for a in rd])
tr = shapely.STRtree(ls)
pt = shapely.points(p)
i1, i2 = tr.query(pt, predicate='dwithin', distance=9.5)
dd = shapely.distance(pt[i1], ls[i2])
bad = dd < wd[i2]
for a, b in zip(i1[bad], i2[bad]):
    if rd[b][2]:
        keep[a] = False
        continue
    s = shapely.line_locate_point(ls[b], pt[a])
    q = shapely.line_interpolate_point(ls[b], s)
    v = p[a] - [q.x, q.y]
    l = np.hypot(*v)
    if l < 0.4 or wd[b] - l > 4.2:
        keep[a] = False
    else:
        p[a] = np.array([q.x, q.y]) + v / l * (wd[b] + 0.2)
V = shapely.union_all(vic).buffer(17)
shapely.prepare(V)
nv = shapely.contains_xy(V, p[:, 0], p[:, 1])
sp = np.where((z > 15.5) & (r < z * 0.21), 1, 0)
sp = np.where((z < 7.5) & (sp == 0), 3, sp)
sp = np.where(nv & (z < 14) & (r < 4), 2, sp)
gx = M[(p[:, 1] - V0).astype(int).clip(0, H - 1), (p[:, 0] - U0).astype(int).clip(0, W - 1)]
keep &= gx == 0
p, z, r, col, sp, ti, tj = [a[keep] for a in (p, z, r, col, sp, ti, tj)]
np.savez('trees.npz', p=p, z=z, r=r, col=col, sp=sp)
cnt = np.bincount(tj * NX + ti, minlength=NX * NY)
print(
    'trees',
    len(p),
    'per tile',
    np.percentile(cnt, [10, 50, 90, 100]),
    'species',
    np.bincount(sp),
    'victory palms',
    (sp == 2).sum(),
)
