"""USGS 2018-19 laser survey: ground, first returns, roofs, tree tops and bridge decks."""

# laser survey, streamed node by node into grids: ground, bridge deck, highest thing at 1 m
from frame import *
import requests, laspy, time, concurrent.futures as cf, numba as nb, os, sys
from collections import Counter

U = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B5_2018/'
S = requests.Session()
S.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=12))
m = S.get(U + 'ept.json').json()
T = Transformer.from_crs(4326, 3857, always_xy=True)
x0, y0 = T.transform(LL[0], LL[1])
x1, y1 = T.transform(LL[2], LL[3])
B = m['bounds']
size = B[3] - B[0]
T2 = Transformer.from_crs(3857, 32617, always_xy=True)


def box(k):
    d, x, y, z = k
    s = size / 2**d
    return B[0] + x * s, B[1] + y * s, B[0] + (x + 1) * s, B[1] + (y + 1) * s


def inside(k):
    b = box(k)
    if not (b[0] < x1 and b[2] > x0 and b[1] < y1 and b[3] > y0):
        return False
    X, Y = T2.transform([b[0], b[2], b[0], b[2]], [b[1], b[1], b[3], b[3]])
    X = np.array(X) - sq.x
    Y = np.array(Y) - sq.y
    u = X * c_ - Y * s_
    v = X * s_ + Y * c_
    return u.max() > U0 and u.min() < U1 and v.max() > V0 and v.min() < V1


H = {}
q = ['0-0-0-0']


def lh(key):
    for i in range(5):
        r = S.get(U + f'ept-hierarchy/{key}.json', timeout=60)
        if r.ok:
            return r.json()


with cf.ThreadPoolExecutor(10) as ex:
    while q:
        nq = []
        for h in ex.map(lh, q):
            for k, v in h.items():
                t = tuple(map(int, k.split('-')))
                if not inside(t):
                    continue
                if v == -1:
                    nq.append(k)
                else:
                    H[t] = v
        q = nq
c = Counter()
for k, v in H.items():
    c[k[0]] += v
print(len(H), dict(sorted(c.items())), flush=True)
MD = int(sys.argv[1]) if len(sys.argv) > 1 else 99
ks = sorted(k for k in H if H[k] > 0 and k[0] <= MD)
print('nodes', len(ks), sum(H[k] for k in ks) / 1e6, flush=True)
if MD == 0:
    sys.exit()
W, HH = U1 - U0, V1 - V0
top = np.full((HH, W), -3000, 'i2')
tcl = np.zeros((HH, W), 'u1')
gs = np.zeros((HH // 2, W // 2), 'f4')
gn = np.zeros((HH // 2, W // 2), 'u2')
ds = np.zeros((HH // 2, W // 2), 'f4')
dn = np.zeros((HH // 2, W // 2), 'u2')
hit = np.zeros((HH // 4, W // 4), 'u2')
CC = np.zeros(256, 'i8')


@nb.njit(nogil=True)
def add(u, v, z, cl, top, tcl, gs, gn, ds, dn, hit, CC):
    h, w = top.shape
    for i in range(len(u)):
        CC[cl[i]] += 1
        if u[i] < 0 or v[i] < 0:
            continue
        a = int(u[i])
        b = int(v[i])
        if a >= w or b >= h:
            continue
        k = cl[i]
        if k == 7 or k == 18:
            continue
        if k == 2:
            gs[b // 2, a // 2] += z[i]
            gn[b // 2, a // 2] += 1
        elif k == 17:
            ds[b // 2, a // 2] += z[i]
            dn[b // 2, a // 2] += 1
        elif k == 9:
            hit[b // 4, a // 4] += 1
        t = int(z[i] * 100)
        if z[i] < 70 and t > top[b, a]:
            top[b, a] = t
            tcl[b, a] = k


def get(k):
    n = '-'.join(map(str, k))
    for i in range(5):
        try:
            r = S.get(U + f'ept-data/{n}.laz', timeout=120)
            if r.ok:
                break
        except Exception:
            time.sleep(2)
    import io

    l = laspy.read(io.BytesIO(r.content))
    X, Y = np.asarray(l.x), np.asarray(l.y)
    z = np.asarray(l.z).astype('f4')
    cl = np.asarray(l.classification).astype('u1')
    b = box(k)
    cx, cy, s = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2
    g = np.linspace(-1, 1, 4)
    a, e = np.meshgrid(g, g)
    a = a.ravel()
    e = e.ravel()
    xx, yy = T2.transform(cx + a * s, cy + e * s)
    xx = np.array(xx) - sq.x
    yy = np.array(yy) - sq.y
    uu = xx * c_ - yy * s_ - U0
    vv = xx * s_ + yy * c_ - V0
    F = lambda a, e: np.c_[np.ones_like(a), a, e, a * a, a * e, e * e, a**3, a * a * e, a * e * e, e**3]
    K = np.linalg.lstsq(F(a, e), np.c_[uu, vv], rcond=None)[0]
    p = F((X - cx) / s, (Y - cy) / s) @ K
    return p[:, 0].astype('f4'), p[:, 1].astype('f4'), z, cl


t = time.time()
n = 0
with cf.ThreadPoolExecutor(8) as ex:
    for a in range(0, len(ks), 64):
        for f in ex.map(get, ks[a : a + 64]):
            add(*f, top, tcl, gs, gn, ds, dn, hit, CC)
            n += len(f[0])
        if a % 512 == 0:
            print(a, len(ks), round(n / 1e6, 1), round(time.time() - t), flush=True)
np.savez(
    'las.npz',
    top=top,
    tcl=tcl,
    g=np.where(gn > 0, gs / np.maximum(gn, 1), np.nan).astype('f4'),
    d=np.where(dn > 0, ds / np.maximum(dn, 1), np.nan).astype('f4'),
    w=hit,
)
print('done', n, {i: int(q) for i, q in enumerate(CC) if q}, flush=True)
