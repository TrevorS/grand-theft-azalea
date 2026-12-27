# Surfaces for each tile: streets, lanes, lots, driveways, sidewalks, curbs, parking rows, crossings; and what each building is
from frame import *
import pickle, shapely, cv2, collections, json, base64, math, time, os, sys
from shapely import LineString, Point, Polygon, box

exec(
    open('pavement.py')
    .read()
    .split("TL_={}")[0]
    .split("nx=cv2")[0]
    .replace("D=pickle.load(open('net.pkl','rb'))", "D=pickle.load(open('net2.pkl','rb'))")
)
MG = 40
exec(open('pavement.py').read().split("TL_={}\n")[1].split("MG=40\n")[0])
TL_ = pickle.load(open('pave0.pkl', 'rb'))
Q = pickle.load(open('bk.pkl', 'rb'))
B, K, FR, NR, SB = Q['B'], Q['K'], Q['FR'], Q['NR'], Q['SB']
OUT = '../nb/out/so/'
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
# ---- what stands on each parcel
pg_ = [uv(p[0]) for p in C['parcel']]
pa = [p[1] for p in C['parcel']]
pT = shapely.STRtree(pg_)
pt = shapely.points([o['x'] for o in B], [o['y'] for o in B])
own = [None] * len(B)
for a, b in pT.query(pt, predicate='within').T:
    c = own[a]
    n = pa[b]
    if c is None or (not pa[c]['YearBuilt'] and n['YearBuilt']) or pg_[b].area < pg_[c].area and n['YearBuilt']:
        own[a] = int(b)
fuel = []
tag = []
for n, t in W.values():
    a = t.get('amenity') or (
        'hotel'
        if t.get('tourism') in ('hotel', 'motel')
        else (
            'mall'
            if t.get('shop') == 'mall'
            else 'market' if t.get('shop') in ('supermarket', 'department_store', 'wholesale') else None
        )
    )
    m = [P[q] for q in n if q in P]
    if a and len(m) > 3 and n[0] == n[-1] and a not in ('parking', 'parking_space'):
        (fuel if a == 'fuel' else tag).append((Polygon(m).buffer(0), a))
for q, t in NT.items():
    if q in P and t.get('amenity') in ('fuel', 'fast_food', 'bank', 'restaurant'):
        (fuel if t['amenity'] == 'fuel' else tag).append((Point(P[q]).buffer(28 if t['amenity'] == 'fuel' else 1), t['amenity']))
fT = shapely.STRtree([f[0] for f in fuel])
tT = shapely.STRtree([f[0] for f in tag])
CC = {
    '349': 10,
    '419': 11,
    '350': 12,
    '304': 13,
    '412': 14,
    '413': 14,
    '3531': 14,
    '353': 15,
    '344': 16,
    '3441': 16,
    '341': 22,
    '3521': 18,
    '352': 18,
    '300': 18,
    '528': 19,
    '423': 19,
    '406': 20,
    '407': 20,
    '326': 20,
    '343': 17,
    '446': 15,
    '414': 21,
    '309': 6,
}
Y = []
ck = collections.Counter()
for i, o in enumerate(B):
    a = pa[own[i]] if own[i] is not None else {}
    y = a.get('YearBuilt') or 0
    k = K[i]
    st = 0
    cc = a.get('Commercial_Cat') or ''
    u = a.get('Property_Use') or ''
    ar = o['area']
    bg = pt[i]
    T_ = [tag[j][1] for j in tT.query(bb0 if False else bg.buffer(max(3, math.sqrt(ar) * 0.45)), predicate='intersects')]
    fu = [j for j in fT.query(bg, predicate='within')]
    if k == 0 or (k in (1, 4) and u[:1] == 'R' and ar < 520 and ar >= 42 and cc in ('RES', '')):
        if k != 1:
            st = 1 if 0 < y < 1946 else 2 if y < 1970 and y else 3 if y and y < 1990 else 4 if y and y < 2010 else 5 if y else 0
        if u and u[:1] in 'C' and cc in CC and k == 0:
            st = CC[cc] if CC[cc] != 6 else 0
        elif st and k != 1:
            K[i] = 0
        if K[i] == 0 and u[:1] in 'E' and ar > 330:
            st = 23
    if K[i] in (2, 3, 4, 5) or st >= 10:
        s2 = CC.get(cc, 0)
        if 'fast_food' in T_ and ar < 700:
            s2 = 10
        elif 'restaurant' in T_ and ar < 1500:
            s2 = 12
        elif 'bank' in T_ and ar < 1500:
            s2 = 13
        elif 'hotel' in T_:
            s2 = 17
        elif 'mall' in T_ and ar > 3000:
            s2 = 21
        elif 'market' in T_ and ar > 1200:
            s2 = 15
        if fu:
            if o['flat'] and 60 < ar < 620 and 3.8 < o['e'] < 7.5 and (NR[i] < 45):
                s2 = 25
            elif ar < 500:
                s2 = 11
        if s2 in (14, 15) and ar < 230:
            s2 = 26
        if s2 == 15 and ar < 1900 or s2 == 14 and ar < 500:
            s2 = 14 if ar > 600 else 26
        if K[i] == 4 and s2 in (0, 18):
            s2 = 18
        if K[i] == 5:
            s2 = s2 if s2 in (16, 22) else 23
        if K[i] == 3 and s2 == 0:
            s2 = 20 if ar < 9000 or u[:1] == 'I' else 15
        if K[i] == 2 and s2 == 0:
            s2 = 26
        st = s2 if s2 != 6 else 0
        if s2 == 6:
            K[i] = 6
    if K[i] == 6:
        st = 0
    if K[i] == 1:
        st = 0
    ck[K[i], st] += 1
    Y.append([st, int(np.clip(y - 1850, 0, 200)) if y else 0, 0, 0])
print('styles', sorted(ck.items()))
print('known year', np.mean([y[1] > 0 for y in Y]))
# ---- tiles
NM = {}


def naip(i, j):
    if (i, j) not in NM:
        a = np.load(f'naip/{i}_{j}.npy').astype('f4')
        NM.clear()
        NM[i, j] = (a, (a[..., 3] - a[..., 0]) / (a[..., 3] + a[..., 0] + 1))
    return NM[i, j]


bi = collections.defaultdict(list)
for i, o in enumerate(B):
    bi[int((o['x'] - U0) // TS), int((V1 - o['y']) // TS)].append(i)
nl_ = [LineString([p[:2] for p in e['p']]) for e in E]
X['net'] = tr(nl_)
NK = lambda u, v: (u > 3700 and v < -7300) or v < -12300 and u < -2600  # sandy verges, no curbs
comm = [g for g, a in zip(pg_, pa) if (a['Property_Use'] or '')[:1] in ('C', 'E', 'I', 'H') and g.area < 4e5]
X['comm'] = tr(comm)


def rows(g):
    o = []
    for q in pg(g):
        if q.area < 45:
            continue
        r = q.minimum_rotated_rectangle
        c = np.array(r.exterior.coords)[:4]
        if len(c) < 4:
            continue
        a, b = c[1] - c[0], c[2] - c[1]
        if np.hypot(*a) < np.hypot(*b):
            a, b = b, a
        L, w = np.hypot(*a), np.hypot(*b)
        t = a / L
        n = np.array([-t[1], t[0]])
        m = c.mean(0)
        if L < 8 or w < 4.4:
            continue
        if w < 8.2:
            Rw = [(0, min(5.4, w - 0.1), 1)]
        elif w < 15:
            d = min(5.4, w / 2 - 0.1)
            Rw = [(d / 2 + 0.05, d, 1), (-d / 2 - 0.05, d, -1)]
        else:
            Rw = []
            y = -w / 2 + 3.3
            Rw.append((y, 5.4, -1))
            y += 5.4 / 2 + 7.2
            while y + 5.4 < w / 2 - 0.3:
                Rw.append((y + 2.7, 5.4, 1))
                y += 5.4
                if y + 5.4 < w / 2 - 0.3:
                    Rw.append((y + 2.7, 5.4, -1))
                    y += 5.4
                y += 7.2
        z = q.buffer(-0.15)
        shapely.prepare(z)
        k = int((L - 1) // 2.7)
        if k < 2:
            continue
        xs = (np.arange(k) - (k - 1) / 2) * 2.7
        for y, d, f in Rw:
            ce = m + np.outer(xs, t) + n * y
            h = np.array([t * 1.3 + n * d * 0.46, t * 1.3 - n * d * 0.46, -t * 1.3 - n * d * 0.46, -t * 1.3 + n * d * 0.46])
            bx = shapely.polygons(ce[:, None] + h[None])
            ok = shapely.contains_properly(z, bx) if False else shapely.covers(z, bx)
            s = 0
            for u in range(k + 1):
                if u == k or not ok[u]:
                    if u - s >= 2:
                        a0, a1 = ce[s], ce[u - 1]
                        o.append((*((a0 + a1) / 2), math.atan2(t[1], t[0]), u - s, d, f))
                    s = u + 1
    return o


def enc(g, cls, ua, vb, o, tol=0.12):
    for q in pg(g):
        q = q.simplify(tol)
        for q in pg(q):
            if q.area < 0.5:
                continue
            R_ = [q.exterior] + [r for r in q.interiors if Polygon(r).area > 0.6]
            o.append(cls)
            o.append(len(R_))
            for r in R_:
                a = (
                    np.round(np.c_[(np.array(r.coords)[:-1] - [ua, 0])[:, 0] * 20, (vb - np.array(r.coords)[:-1][:, 1]) * 20])
                    .clip(0, 20480)
                    .astype(int)
                )
                o.append(len(a))
                o += a.ravel().tolist()


def encl(g, ua, vb, o, tol=0.1, mn=1.0):
    for l in shapely.get_parts(
        shapely.line_merge(shapely.union_all([x for x in shapely.get_parts(g) if x.geom_type == 'LineString']))
        if not g.is_empty
        else g
    ):
        if l.geom_type != 'LineString' or l.length < mn:
            continue
        a = np.array(l.simplify(tol).coords)
        a = np.round(np.c_[(a[:, 0] - ua) * 20, (vb - a[:, 1]) * 20]).clip(-32000, 32000).astype(int)
        o.append(len(a))
        o += a.ravel().tolist()


FL = shapely.union_all([g.buffer(0.4) for g, c in pickle.load(open('fields.pkl', 'rb')) if c in (6, 7, 8, 9, 10, 11)])
ONLY = 'fields' in __import__('sys').argv
T = np.load('trees.npz')
tp = T['p'].copy()
keep = np.ones(len(tp), bool)
st = collections.Counter()
tot = 0
t0 = time.time()
for i in range(NX):
    for j in range(NY):
        ua, vb = U0 + i * TS, V1 - j * TS
        b = box(ua - MG, vb - TS - MG, ua + TS + MG, vb + (MG if j else 0))
        if ONLY and not FL.intersects(b):
            continue
        tb = box(ua, vb - TS, ua + TS, vb)
        G = TL_[i, j]
        road, ser, lot, isl, bld = (G[k] for k in ('road', 'ser', 'lot', 'isl', 'bld'))
        a4, nd = naip(i, j)
        # paved ground around shops and schools that nobody has mapped
        m = (nd < 0.02) & ((a4[..., :3].max(2) - a4[..., :3].min(2)) < a4[..., :3].max(2) * 0.2) & (a4[..., 1] > 45)
        cm = near('comm', b)
        if cm:
            M = np.zeros((TS, TS), 'u1')
            for q in pg(U(cm)):
                cv2.fillPoly(
                    M,
                    [
                        np.round(
                            (np.array(r.coords) - [ua, 0]) * [1, 0] + (np.array([0, vb]) - np.array(r.coords) * [0, 1])
                        ).astype(np.int32)
                        for r in [q.exterior, *q.interiors]
                    ],
                    1,
                )
            z = cv2.morphologyEx((m & (M > 0)).astype('u1'), cv2.MORPH_CLOSE, np.ones((5, 5), 'u1'))
            z = cv2.morphologyEx(z, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
            cs, hi = cv2.findContours(z, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
            ex = []
            for q, (c, h) in enumerate(zip(cs, hi[0] if hi is not None else [])):
                if h[3] >= 0 or len(c) < 4 or cv2.contourArea(c) < 160:
                    continue
                ho = []
                k = h[2]
                while k >= 0:
                    if len(cs[k]) > 3 and cv2.contourArea(cs[k]) > 40:
                        ho.append(cs[k][:, 0])
                    k = hi[0][k][0]
                f = lambda c: np.c_[c[:, 0] + ua + 0.5, vb - c[:, 1] - 0.5]
                ex += pg(Polygon(f(c[:, 0]), [f(h) for h in ho]).simplify(1.3).buffer(0.5))
            if ex:
                lot = U([lot, F(F(F(F(U(ex), U([road.buffer(0.6)])), ser), bld.buffer(0.3)), isl)])
                st['found lots'] += len(ex)
        lot = U([F(lot, FL.intersection(b)).buffer(-0.6).buffer(0.6)]) if not lot.is_empty else lot
        # driveways: where the photo shows a bare strip from the street to the house
        dv = near('drv', b)
        dT = shapely.STRtree(dv) if dv else None
        nw = []
        Sx = 4
        n = (TS + 2 * MG) * 2
        RM = np.zeros((n, n), 'u1')
        for q in pg(road) + pg(ser):
            cv2.fillPoly(
                RM,
                [
                    np.round((np.array(r.coords) - [ua - MG, vb - TS - MG]) * 2 * 16 - 8).astype(np.int32)
                    for r in [q.exterior, *q.interiors]
                ],
                1,
                shift=4,
            )
        BMk = np.zeros((n, n), 'u1')
        for q in pg(bld):
            cv2.fillPoly(
                BMk, [np.round((np.array(q.exterior.coords) - [ua - MG, vb - TS - MG]) * 2 * 16 - 8).astype(np.int32)], 1, shift=4
            )
        at = lambda A, u, v: A[
            ((v - (vb - TS - MG)) * 2).astype(int).clip(0, n - 1), ((u - (ua - MG)) * 2).astype(int).clip(0, n - 1)
        ]
        for k in bi[i, j]:
            o = B[k]
            if K[k] != 0 or Y[k][0] > 5 or NR[k] > 60 or not o['r'] or o['area'] > 520:
                continue
            c, s = math.cos(o['th']), math.sin(o['th'])
            r = np.array([q[:4] for q in o['r']], float)
            fr = int(FR[k])
            sg = 1 if fr in (0, 2) else -1
            ax = 0 if fr < 2 else 1
            fp = max(sg * q[ax] + q[2 + ax] for q in r)
            lo = min(q[1 - ax] - q[3 - ax] for q in r)
            hi_ = max(q[1 - ax] + q[3 - ax] for q in r)
            N2 = np.array([sg, 0.0]) if ax == 0 else np.array([0.0, sg])
            T2 = np.array([0.0, 1.0]) if ax == 0 else np.array([1.0, 0.0])
            rt = lambda v: np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c])
            nn, tt = rt(N2), rt(T2)
            o0 = np.array([o['x'], o['y']])
            if dT is not None and len(
                dT.query(bb[0] if False else Point(o0).buffer(max(hi_ - lo, 8) * 0.5 + 2), predicate='intersects')
            ):
                q = [dv[z] for z in dT.query(Point(o0).buffer(max(hi_ - lo, 8) * 0.5 + 3), predicate='intersects')]
                cc = np.array(shapely.union_all(q).intersection(Point(o0).buffer(max(hi_ - lo, 8) * 0.5 + 4)).centroid.coords)
                if len(cc):
                    d = float((cc[0] - o0) @ tt)
                    Y[k][2] = 2 if d > hi_ - 1 or d < lo + 1 else 1
                    Y[k][3] = int(np.clip(round((d + 20) * 6), 0, 255))
                    st['mapped drive'] += 1
                continue
            ds = np.arange(2.0, 56.0, 0.5)
            bs = None
            for d in np.arange(lo - 3.2, hi_ + 3.3, 1.3):
                if hi_ - 0.9 < d < hi_ + 1.4 or lo - 1.4 < d < lo + 0.9:
                    continue
                L_ = o0 + tt * d + nn * (fp - (5.5 if d > hi_ or d < lo else 0))
                p = L_ + np.outer(ds, nn)
                rd = at(RM, p[:, 0], p[:, 1])
                z = np.argmax(rd)
                if not rd[z] or z < 6:
                    continue
                q = p[:z]
                if at(BMk, q[2:, 0], q[2:, 1]).any():
                    continue
                x = (q[:, 0] - ua).astype(int).clip(0, TS - 1)
                y = (vb - q[:, 1]).astype(int).clip(0, TS - 1)
                v = nd[y, x]
                sc = np.sort(v)[: max(3, int(len(v) * 0.8))].mean() + (0.02 if abs(d) < 2 else 0)
                if bs is None or sc < bs[0]:
                    bs = (sc, d, L_, z)
            if bs is None:
                continue
            _, d, L_, z = bs
            e_ = L_ + nn * (ds[z] + 0.8)
            w = 1.5 if d > hi_ or d < lo or Y[k][0] < 4 else 2.4
            nw.append(LineString([L_ + nn * (-0.2), e_]).buffer(w, cap_style='flat'))
            Y[k][2] = 2 if d > hi_ or d < lo else 1
            Y[k][3] = int(np.clip(round((d + 20) * 6), 0, 255))
            st['new drive'] += 1
        dr = F(F(F(F(U(dv + nw), road), ser), bld), isl)
        lot = F(lot, dr)
        # sidewalks: mapped ones, and a band beside the curb in the older grid and along the main streets
        nr = [E[q] for q in near('net', b, 0)]
        wl = near('walk', b)
        W1 = U([l.buffer(0.8) for l in wl if not l.is_empty])
        big = [
            nl_[q].buffer(E[q]['w'] / 2 + 6, cap_style='flat')
            for q in near('net', b, 0)
            if not E[q]['b']
            and (E[q]['k'] >= 1.5 and E[q]['k'] < 3 or E[q]['k'] == 1 and N[E[q]['a']][1] > -4700 and nl_[q].length > 40)
            and not NK(*N[E[q]['a']])
        ]
        r2 = road.buffer(2.75)
        r1 = road.buffer(1.2)
        zone = U([clip(q, b) for q in big])
        band = (
            shapely.intersection(F(F(r2, r1), isl.buffer(0.6) if not isl.is_empty else isl), zone, grid_size=0.01)
            if not zone.is_empty
            else Polygon()
        )
        band = F(band, W1.buffer(3) if not W1.is_empty else W1)
        side = F(F(F(U([band, W1]), U([road, ser, lot])), bld.buffer(0.15)), dr)
        side = U([q for q in pg(side) if q.area > 3])
        ml = shapely.intersection(road.buffer(1.97).boundary, zone) if not zone.is_empty else LineString()
        ml = ml.difference(isl.buffer(2.2)).difference(W1.buffer(3)) if not ml.is_empty else ml
        loops = [x for x in list(shapely.get_parts(ml)) + wl if x.geom_type == 'LineString' and x.length > 14]
        # curbs
        kz = road.boundary.difference(U([ser.buffer(0.5), dr.buffer(0.35), lot.buffer(0.05)])).intersection(tb.buffer(-0.02))
        kb = []
        for l in shapely.get_parts(shapely.line_merge(kz) if kz.geom_type != 'LineString' else kz):
            if l.geom_type != 'LineString' or l.length < 1.2:
                continue
            m = l.interpolate(0.5, normalized=True)
            if NK(m.x, m.y) and not isl.buffer(0.3).intersects(m):
                st['soft edge km'] += l.length / 1000
                continue
            kb.append(l)
            st['curb km'] += l.length / 1000
        # planted islands stay ground; thin ones are concrete
        thin = U([q for q in pg(isl) if q.area / max(q.length, 1) * 2 < 1.5])
        R3 = rows(shapely.intersection(U([lot]), tb, grid_size=0.01))
        o = []
        cut = lambda g: shapely.intersection(U([g]), tb, grid_size=0.01) if not g.is_empty else g
        for g, c in ((road, 0), (ser, 1), (lot, 2), (dr, 3), (thin, 4), (side, 5)):
            enc(cut(g), c, ua, vb, o)
        kk = []
        encl(shapely.MultiLineString(kb), ua, vb, kk) if kb else 0
        ww = []
        for l in loops:
            encl(l.intersection(tb), ua, vb, ww, 0.3, 12)
        xs = []
        for q in near('walk', b, 0)[:0]:
            pass
        for l, mk in cross:
            if tb.contains(l.centroid) and l.length > 3 and l.intersects(road.buffer(0.5)):
                a, z = l.coords[0], l.coords[-1]
                xs += [round((a[0] - ua) * 20), round((vb - a[1]) * 20), round((z[0] - ua) * 20), round((vb - z[1]) * 20)]
        st['crossings'] += len(xs) // 4
        st['stalls'] += sum(r[3] for r in R3)
        st['walk km'] += sum(l.length for l in loops) / 1000
        r_ = []
        [
            r_.extend([round((r[0] - ua) * 20), round((vb - r[1]) * 20), round(r[2] * 10000), r[3], round(r[4] * 20) * r[5]])
            for r in R3
        ]
        # trunks
        ix = np.where((tp[:, 0] >= ua) & (tp[:, 0] < ua + TS) & (tp[:, 1] < vb) & (tp[:, 1] >= vb - TS))[0]
        if len(ix):
            M = np.zeros((n, n), 'u1')
            for q in pg(U([road, ser, lot, dr, side])):
                cv2.fillPoly(
                    M,
                    [
                        np.round((np.array(r.coords) - [ua - MG, vb - TS - MG]) * 2 * 16 - 8).astype(np.int32)
                        for r in [q.exterior, *q.interiors]
                    ],
                    1,
                    shift=4,
                )
            M |= BMk
            M = cv2.dilate(M, np.ones((3, 3), 'u1'))
            dt, lb = cv2.distanceTransformWithLabels(M, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            zy, zx = np.where(M == 0)
            lut = np.zeros((lb.max() + 1, 2), int)
            lut[lb[zy, zx]] = np.c_[zx, zy]
            x = ((tp[ix, 0] - (ua - MG)) * 2).astype(int).clip(0, n - 1)
            y = ((tp[ix, 1] - (vb - TS - MG)) * 2).astype(int).clip(0, n - 1)
            on = M[y, x] > 0
            far = dt[y, x] > 7 * 2
            tg = lut[lb[y, x]] / 2.0 + [ua - MG + 0.25, vb - TS - MG + 0.25]
            mv = on & ~far
            tp[ix[mv]] = tg[mv]
            keep[ix[on & far]] = False
            st['trees moved'] += int(mv.sum())
            st['trees dropped'] += int((on & far).sum())
        J = dict(
            s=b64(o, '<i2'),
            k=b64(kk, '<i2'),
            w=b64(ww, '<i2'),
            r=b64(r_, '<i2'),
            x=b64(xs, '<i2'),
            y=b64([Y[k] + [K[k]] for k in bi[i, j]], 'u1'),
        )
        tot += len(json.dumps(J))
        json.dump(J, open(f'surf/{i}_{j}.json', 'w'))
    print(i, round(time.time() - t0), {k: round(v) for k, v in st.items()}, round(tot / 1e6, 1), 'MB', flush=True)
if not ONLY:
    np.savez('treefix.npz', p=tp[keep], k=np.where(keep)[0])
