"""Picks an outline, a height, a roof shape and a kind for every building."""

# every building outline -> up to four roof blocks with measured eave and ridge, roof colour from the photo
from frame import *
import duckdb, pickle, shapely, cv2, numba as nb, collections, time
from scipy import ndimage as nd

t0 = time.time()
L = np.load('las.npz')
g = L['g'].copy()
ok = np.isfinite(g)
f = np.where(ok, g, 0)
w = ok.astype('f4')
out = g.copy()
for s in (1, 2, 4, 8, 20, 60):
    a = cv2.GaussianBlur(f, (0, 0), s)
    b = cv2.GaussianBlur(w, (0, 0), s)
    m = ~np.isfinite(out) & (b > 0.04)
    out[m] = a[m] / b[m]
out[~np.isfinite(out)] = 0.3
G = out.astype('f4')
np.save('ground2.npy', G)
top = L['top'].astype('f4') / 100
g1 = cv2.resize(G, (top.shape[1], top.shape[0]), interpolation=cv2.INTER_LINEAR)
chm = np.where(top > -20, top - g1, 0).astype('f4')
tcl = L['tcl']
np.save('chm.npy', chm)
print('ground', time.time() - t0, flush=True)
c = duckdb.connect('ov.db', read_only=True)
c.execute('LOAD spatial')
B = c.execute('select height,num_floors,class,subtype,nm,g from b').fetchall()
pg = shapely.from_wkb([bytes(b[5]) for b in B])
xy = shapely.get_coordinates(pg)
u, v = ll2uv(xy[:, 0], xy[:, 1])
pg = shapely.make_valid(shapely.set_coordinates(pg, np.c_[u, v]))
ct = shapely.centroid(pg)
cx, cy = shapely.get_x(ct), shapely.get_y(ct)
# the roads win where an outline crosses one
D = pickle.load(open('net.pkl', 'rb'))
rd = shapely.union_all(
    [shapely.LineString([p[:2] for p in e['p']]).buffer(e['w'] / 2) for e in D['E'] if e['k'] >= 1 and not e['b']]
)
shapely.prepare(rd)


@nb.njit
def big(M):
    h, w = M.shape
    H = np.zeros(w, np.int64)
    best = 0
    R = (0, 0, 0, 0)
    for i in range(h):
        for j in range(w):
            H[j] = H[j] + 1 if M[i, j] else 0
        for j in range(w):
            if H[j] == 0:
                continue
            m = H[j]
            for k in range(j, w):
                if H[k] == 0:
                    break
                if H[k] < m:
                    m = H[k]
                a = m * (k - j + 1)
                if a > best:
                    best = a
                    R = (i - m + 1, j, i + 1, k + 1)
    return best, R


photo = {}


def ph(i, j):
    if (i, j) not in photo:
        if len(photo) > 14:
            photo.pop(next(iter(photo)))
        photo[i, j] = np.load(f'naip/{i}_{j}.npy')
    return photo[i, j]


O = []
n = 0
order = np.lexsort((cx // TS, -(cy // TS)))
CS = 0.5
for q in order:
    x, y = cx[q], cy[q]
    if not (U0 < x < U1 and V0 < y < V1):
        continue
    P = pg[q]
    if P.geom_type != 'Polygon':
        ps = [z for z in shapely.get_parts(P) if z.geom_type == 'Polygon']
        if not ps:
            continue
        P = max(ps, key=lambda z: z.area)
    if P.area < 9:
        continue
    if rd.intersects(P):
        P = P.difference(rd)
        ps = [z for z in shapely.get_parts(P) if z.geom_type == 'Polygon' and z.area > 14]
        if not ps:
            continue
        P = max(ps, key=lambda z: z.area)
    e = np.array(P.exterior.simplify(0.3).coords)
    d = np.diff(e, axis=0)
    l = np.hypot(d[:, 0], d[:, 1])
    an = np.arctan2(d[:, 1], d[:, 0]) % (np.pi / 2)
    k = np.argmax(l)
    a0 = an[k]
    dv = (an - a0 + np.pi / 4) % (np.pi / 2) - np.pi / 4
    m = abs(dv) < 0.2
    th = a0 + (dv[m] * l[m]).sum() / l[m].sum()
    C, S = np.cos(th), np.sin(th)
    loc = np.c_[(e[:, 0] - x) * C + (e[:, 1] - y) * S, -(e[:, 0] - x) * S + (e[:, 1] - y) * C]
    lo = loc.min(0) - 0.5
    hi = loc.max(0) + 0.5
    W, H = ((hi - lo) / CS).astype(int) + 1
    kd = B[q][3] or B[q][2] or ''
    # heights straight from the survey
    x0, y0 = int(P.bounds[0] - U0), int(P.bounds[1] - V0)
    x1, y1 = int(P.bounds[2] - U0) + 1, int(P.bounds[3] - V0) + 1
    yy, xx = np.mgrid[max(0, y0) : min(TS * NY, y1), max(0, x0) : min(TS * NX, x1)]
    if not xx.size:
        continue
    ins = shapely.contains_xy(P, xx + U0 + 0.5, yy + V0 + 0.5)
    hh = chm[yy, xx]
    six = ins & (tcl[yy, xx] == 6) & (hh > 1.6)
    z = hh[ins & (hh > 1.6)]
    lab = six.sum() >= max(5, 0.2 * ins.sum())
    z = hh[six] if lab else z
    gz = np.median(g1[yy, xx])
    seen = len(z) >= max(4, 0.3 * ins.sum())
    if seen:
        pk = float(np.percentile(z, 92))
        ev = float(np.percentile(z, 12))
        md = float(np.median(z))
    else:
        pk = float(B[q][0] or (4.6 if P.area > 60 else 2.8))
        ev = pk * 0.62 if P.area < 400 else pk
        md = (pk + ev) / 2
    pk = min(pk, 46)
    tree = seen and not lab and P.area < 420 and pk > 7.5
    if tree:
        z2 = z[z < 7]
        pk = float(np.percentile(z2, 85)) if len(z2) > 5 else 5.2
        ev = float(np.percentile(z2, 15)) if len(z2) > 5 else 3
    a, b = int((x - U0) // TS), int((V1 - y) // TS)
    p = ph(a, b)
    px = np.clip((xx + U0 - (U0 + a * TS)).astype(int), 0, TS - 1)
    py = np.clip(((V1 - b * TS) - (yy + V0) - 1).astype(int), 0, TS - 1)
    col = np.median(p[py[ins], px[ins], :3], 0) if ins.any() else np.array([120, 115, 110])
    nd_ = p[py[ins], px[ins]].astype(float).mean(0) if ins.any() else np.array([1, 1, 1, 1])
    green = (nd_[3] - nd_[0]) / (nd_[3] + nd_[0] + 1)
    flat = (pk - ev < 1.15 and P.area > 90) or P.area > 900 or pk > 13
    Rr = []
    if W * H < 360000 and P.area < 4500:
        M = np.zeros((H, W), 'u1')
        cv2.fillPoly(M, [np.round((loc - lo) / CS - 0.5).astype(np.int32)], 1)
        tot = M.sum()
        for it in range(5 if P.area > 60 else 1):
            bt, (i0, j0, i1, j1) = big(M)
            if bt * CS * CS < 5 or bt < 0.035 * tot:
                break
            Rr.append([lo[0] + j0 * CS, lo[1] + i0 * CS, lo[0] + j1 * CS, lo[1] + i1 * CS])
            M[i0:i1, j0:j1] = 0
            if M.sum() < 0.07 * tot:
                break
        cov = 1 - M.sum() / max(tot, 1)
    else:
        cov = 0
    poly = None
    if cov < 0.8 or not Rr:
        poly = np.array(P.simplify(0.6).exterior.coords)[:-1] - [x, y]
        Rr = []
        flat = True
    # which way each ridge runs, and whether its ends are hipped
    rr = []
    for r in Rr:
        rx, ry = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        hx, hy = (r[2] - r[0]) / 2, (r[3] - r[1]) / 2

        def hat(ax, ay):
            uu = x + (rx + ax) * C - (ry + ay) * S - U0
            vv = y + (rx + ax) * S + (ry + ay) * C - V0
            i, j = int(vv), int(uu)
            if i < 1 or j < 1 or i >= TS * NY - 1 or j >= TS * NX - 1:
                return np.nan
            s = chm[i - 1 : i + 2, j - 1 : j + 2]
            s = s[(s > 1.5) & (s < 14)]
            return np.median(s) if len(s) else np.nan

        ea = np.nanmean([hat(hx * 0.86, 0), hat(-hx * 0.86, 0), 0 * 1.0 if 0 else np.nan]) if hx > 1 else np.nan
        eb = np.nanmean([hat(0, hy * 0.86), hat(0, -hy * 0.86)]) if hy > 1 else np.nan
        lng = hx >= hy
        if np.isfinite(ea) and np.isfinite(eb) and not tree and abs(ea - eb) > 0.5 and min(hx, hy) / max(hx, hy) > 0.55:
            ax = ea > eb
        else:
            ax = lng
        en = ea if ax else eb
        hip = not (np.isfinite(en) and en > (pk * 0.55 + ev * 0.45) + 0.15)
        rr.append([rx, ry, hx, hy, int(ax), int(hip)])
    O.append(
        dict(
            x=x,
            y=y,
            th=th,
            z=float(gz),
            e=ev,
            p=pk,
            flat=int(flat),
            r=rr,
            poly=poly,
            col=[int(t) for t in col],
            area=P.area,
            k=kd,
            c=B[q][2] or '',
            nm=B[q][4],
            gr=green,
            seen=seen,
        )
    )
    n += 1
    if n % 10000 == 0:
        print(n, round(time.time() - t0), flush=True)
pickle.dump(O, open('bld.pkl', 'wb'))
print(
    len(O),
    'poly',
    sum(o['poly'] is not None for o in O),
    'rects',
    sum(len(o['r']) for o in O),
    'flat',
    sum(o['flat'] for o in O),
    'hip',
    np.mean([r[5] for o in O for r in o['r'] if not o['flat']]),
    'unseen',
    np.mean([not o['seen'] for o in O]),
    np.percentile([o['e'] for o in O], [5, 25, 50, 75, 95]),
    np.percentile([o['p'] for o in O], [5, 25, 50, 75, 95]),
    time.time() - t0,
)
