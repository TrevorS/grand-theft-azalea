from frame import *
import pickle, json, base64, shapely, cv2, os, collections, duckdb, re, sys
from shapely.geometry import Polygon, LineString, Point, box

b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
D = pickle.load(open('net.pkl', 'rb'))
B = pickle.load(open('bld.pkl', 'rb'))
T = np.load('trees.npz')
G = np.load('ground2.npy')
OUT = '../nb/out/so'
os.makedirs(OUT, exist_ok=True)


def polys(test):
    o = []
    for n, t in W.values():
        if test(t) and len(n) > 3 and n[0] == n[-1] and all(q in P for q in n):
            o.append(Polygon([P[q] for q in n]).buffer(0))
    for m, t in R.values():
        if not test(t):
            continue
        ro = {'outer': [], 'inner': []}
        for ty, r, rr in m:
            if ty == 'way' and r in W:
                p = [P[q] for q in W[r][0] if q in P]
                if len(p) > 1:
                    ro['inner' if rr == 'inner' else 'outer'].append(LineString(p))
        if not ro['outer']:
            continue
        a = shapely.union_all([shapely.Polygon(g.exterior) for g in shapely.polygonize([shapely.union_all(ro['outer'])]).geoms])
        if ro['inner']:
            a = a.difference(shapely.union_all([g for g in shapely.polygonize([shapely.union_all(ro['inner'])]).geoms]))
        if a.is_empty:  # river reaching past the download: close it on the edge of the map
            ls = shapely.union_all(ro['outer'])
            o.append(('open', ls))
            continue
        o.append(a)
    return o


wt = polys(lambda t: t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('natural') == 'bay')
op = [x for x in wt if isinstance(x, tuple)]
WA = shapely.union_all([x for x in wt if not isinstance(x, tuple)])
print('water km2', WA.area / 1e6, 'open', len(op))
MA = shapely.union_all([x for x in polys(lambda t: t.get('natural') == 'wetland') if not isinstance(x, tuple)])
print('marsh', MA.area / 1e6)


def ras(g, s):
    H_, W_ = TS * NY // s, TS * NX // s
    M = np.zeros((H_, W_), 'u1')
    for q in shapely.get_parts(g):
        if q.geom_type != 'Polygon':
            continue
        cv2.fillPoly(
            M,
            [np.round((np.array(q.exterior.coords) - [U0, V0]) / s - 0.5).astype(np.int32)]
            + [np.round((np.array(i.coords) - [U0, V0]) / s - 0.5).astype(np.int32) for i in q.interiors],
            255,
        )
    return M


S = 4
Mw = ras(WA, S)
Mm = ras(MA, S)
# the photo decides the shoreline where the map is coarse: dark, no leaf, low ground
nd = np.zeros_like(Mw, 'f4')
br = np.zeros_like(nd)
for i in range(NX):
    for j in range(NY):
        im = cv2.resize(np.load(f'naip/{i}_{j}.npy'), (256, 256), interpolation=cv2.INTER_AREA).astype('f4')
        q = (im[..., 3] - im[..., 0]) / (im[..., 3] + im[..., 0] + 1)
        y0 = (NY - 1 - j) * 256
        nd[y0 : y0 + 256, i * 256 : i * 256 + 256] = q[::-1]
        br[y0 : y0 + 256, i * 256 : i * 256 + 256] = im[..., 3][::-1]
g4 = cv2.resize(G, (Mw.shape[1], Mw.shape[0]), interpolation=cv2.INTER_AREA)
hit = np.load('las.npz')['w']
BM = cv2.resize(np.load('bmask.npy'), (Mw.shape[1], Mw.shape[0]), interpolation=cv2.INTER_AREA)
low = ((g4 < 0.75) & (Mm == 0) & (BM == 0)).astype('u1')
low = cv2.morphologyEx(low, cv2.MORPH_OPEN, np.ones((3, 3), 'u1'))
nl, lb, st, _ = cv2.connectedComponentsWithStats(low)
big = st[:, 4] > 1900
big[0] = False
wat = (big[lb] & (nd < 0.2)) | (Mw > 0)
wat = cv2.morphologyEx(wat.astype('u1'), cv2.MORPH_CLOSE, np.ones((3, 3), 'u1'))
creek = (Mm > 0) & (nd < -0.12) & (br < 60) & (g4 < -0.1)
creek = cv2.morphologyEx(creek.astype('u1'), cv2.MORPH_OPEN, np.ones((3, 3), 'u1'))
wat = wat | creek
marsh = ((Mm > 0) & (g4 < 2.6) & (wat == 0) & (BM == 0)).astype('u1')
nr = cv2.dilate(((wat > 0) | (marsh > 0)).astype('u1'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
mud = (g4 < 1.35) & (wat == 0) & (BM == 0) & (nr > 0) & (nd < 0.42)
mud = cv2.morphologyEx(mud.astype('u1'), cv2.MORPH_OPEN, np.ones((3, 3), 'u1'))
marsh = ((marsh > 0) | (mud > 0)).astype('u1')
veg = np.round(np.clip((cv2.GaussianBlur(nd, (0, 0), 0.8) + 0.09) * 3.5, 0, 1) * 11) * 23
print('water', wat.mean(), 'marsh', marsh.mean())
np.savez('mask.npz', w=wat, m=marsh)
TK = shapely.union_all(
    [
        Polygon([P[q] for q in n if q in P]).buffer(3)
        for n, t in W.values()
        if t.get('man_made') in ('storage_tank', 'water_tower') and len([q for q in n if q in P]) > 3
    ]
)
shapely.prepare(TK)
B = [o for o in B if not (TK.contains(Point(o['x'], o['y'])) and o['area'] < 700)]
print('left', len(B))
# what kind of building
LU = {
    k: shapely.union_all([x for x in polys(f) if not isinstance(x, tuple)])
    for k, f in dict(
        ret=lambda t: t.get('landuse') in ('retail', 'commercial') or t.get('shop') == 'mall',
        ind=lambda t: t.get('landuse') == 'industrial',
        sch=lambda t: t.get('amenity') in ('school', 'college', 'university', 'hospital'),
        chu=lambda t: t.get('amenity') == 'place_of_worship' or t.get('landuse') == 'religious',
    ).items()
}
for v in LU.values():
    shapely.prepare(v)
pt = shapely.points([o['x'] for o in B], [o['y'] for o in B])
inn = {k: shapely.contains(v, pt) for k, v in LU.items()}
K = []
for i, o in enumerate(B):
    a, c, k = o['area'], o['c'] or '', o['k'] or ''
    if a < 42:
        q = 1
    elif k in ('religious',) or 'church' in c:
        q = 6
    elif (
        inn['sch'][i] or k in ('education', 'medical', 'civic') or c in ('school', 'college', 'hospital', 'government', 'library')
    ):
        q = 5
    elif c in ('apartments', 'dormitory', 'hotel'):
        q = 4
    elif inn['ind'][i] or c in ('industrial', 'warehouse', 'hangar'):
        q = 3
    elif inn['ret'][i] or c in ('commercial', 'retail', 'office'):
        q = 2 if a < 3000 else 3
    elif o['flat'] and a > 330:
        q = 2 if a < 2500 else 3
    elif a > 520:
        q = 4
    else:
        q = 0
    K.append(q)
print('kinds', collections.Counter(K))
# which wall faces the street
rl = [(shapely.LineString([p[:2] for p in e['p']]), e) for e in D['E'] if e['k'] >= 1 and not e['b']]
tr = shapely.STRtree([a for a, _ in rl])
ix = tr.query_nearest(pt, max_distance=120, all_matches=False)
near = {int(a): int(b) for a, b in ix.T}
FR = np.zeros(len(B), int)
NR = np.full(len(B), 999.0)
for i, o in enumerate(B):
    if i not in near:
        continue
    l = rl[near[i]][0]
    q = l.interpolate(l.project(pt[i]))
    dx, dy = q.x - o['x'], q.y - o['y']
    C, Sn = np.cos(o['th']), np.sin(o['th'])
    a, b = dx * C + dy * Sn, -dx * Sn + dy * C
    FR[i] = (0 if a > 0 else 1) if abs(a) > abs(b) else (2 if b > 0 else 3)
    NR[i] = np.hypot(dx, dy)
# names for signs: places the public walks into, never a person's practice, and chains only by what they are
c = duckdb.connect('ov.db', read_only=True)
PL = c.execute("select nm,cat,tax,brand,confidence,os,g from pl where confidence>.62").fetchall()
pg = shapely.from_wkb([bytes(r[6]) for r in PL])
pu, pv = ll2uv(shapely.get_x(pg), shapely.get_y(pg))
OK = {
    'restaurant': 'Restaurant',
    'casual_eatery': 'Cafe',
    'fast_food_restaurant': 'Burgers',
    'food_and_beverage_store': 'Market',
    'bar': 'Bar',
    'convenience_store': 'Corner store',
    'gas_station': 'Gas',
    'grocery_store': 'Groceries',
    'supermarket': 'Groceries',
    'pharmacy': 'Pharmacy',
    'hotel': 'Hotel',
    'motel': 'Motel',
    'christian_place_of_worship': '',
    'place_of_worship': '',
    'school': '',
    'elementary_school': '',
    'high_school': '',
    'middle_school': '',
    'library': '',
    'post_office': 'Post office',
    'fashion_and_apparel_store': 'Clothing',
    'electronics_store': 'Electronics',
    'second_hand_store': 'Thrift',
    'flowers_and_gifts_store': 'Gifts',
    'hardware_home_and_garden_store': 'Hardware',
    'animal_or_pet_service': 'Pets',
    'auto_dealer': 'Cars',
    'automotive_service': 'Auto repair',
    'bank_or_credit_union': 'Bank',
    'coffee_shop': 'Coffee',
    'bakery': 'Bakery',
    'gym': 'Gym',
    'movie_theater': 'Cinema',
    'bookstore': 'Books',
    'college_university': '',
    'museum': '',
    'laundry_service': 'Laundry',
    'sport_or_fitness_facility': 'Gym',
    'storage_facility': 'Storage',
}
cn = collections.Counter((r[0] or '').lower() for r in PL)
SG = []
for r, x, y in zip(PL, pu, pv):
    if r[1] not in OK or not r[0] or not (U0 < x < U1 and V0 < y < V1):
        continue
    if r[5] and 'clos' in str(r[5]):
        continue
    chain = bool(r[3]) or cn[r[0].lower()] > 1
    nm = OK[r[1]] if chain else r[0]
    if not nm:
        continue
    nm = re.sub(r'\s*[-|,(@:].*$', '', nm).strip()
    nm = re.sub(r'[ ,]*\b(Llc|LLC|Inc|INC|Co)\.?$', '', nm).strip()
    if not 2 < len(nm) < 30 or re.search(r'\d{3}|Savannah$', nm) and chain:
        continue
    SG.append((x, y, nm, chain))
bt = shapely.STRtree(
    [
        box(
            o['x'] - 3 - np.sqrt(o['area']) * 0.6,
            o['y'] - 3 - np.sqrt(o['area']) * 0.6,
            o['x'] + 3 + np.sqrt(o['area']) * 0.6,
            o['y'] + 3 + np.sqrt(o['area']) * 0.6,
        )
        for o in B
    ]
)
SB = collections.defaultdict(list)
for x, y, nm, ch in SG:
    c_ = [
        (np.hypot(B[i]['x'] - x, B[i]['y'] - y) / np.sqrt(B[i]['area']), i)
        for i in bt.query(Point(x, y))
        if K[i] in (2, 3, 4, 5, 6) or K[i] == 0 and B[i]['area'] > 90
    ]
    if not c_:
        continue
    i = int(min(c_)[1])
    if nm not in SB[i]:
        SB[i].append(nm)
SB[49129] = ['Jalapeños'] + [x for x in SB.get(49129, []) if x != 'Restaurant']
print('signs on', len(SB), 'buildings', [SB[i] for i in list(SB)[:14]])
pickle.dump(dict(B=B, K=K, FR=FR, NR=NR, SB=dict(SB)), open('bk.pkl', 'wb'))
# ---- write
bi = collections.defaultdict(list)
for i, o in enumerate(B):
    bi[int((o['x'] - U0) // TS), int((V1 - o['y']) // TS)].append(i)
if os.path.exists('treefix.npz'):
    F_ = np.load('treefix.npz')
    T = dict(p=F_['p'], r=T['r'][F_['k']], z=T['z'][F_['k']], col=T['col'][F_['k']], sp=T['sp'][F_['k']])
ti = ((T['p'][:, 0] - U0) // TS).astype(int)
tj = ((V1 - T['p'][:, 1]) // TS).astype(int)
g16 = cv2.copyMakeBorder(G, 4, 4, 4, 4, cv2.BORDER_REPLICATE)
tot = 0
idx = {}
rng = np.random.default_rng(1)
for i in range(NX):
    for j in range(NY):
        ua, vb = U0 + i * TS, V1 - j * TS
        gx = (np.arange(129) * 8 + i * TS) // 2 + 4
        gy = ((NY - j) * TS - np.arange(129) * 8) // 2 + 4
        gb = cv2.blur(g16, (3, 3))
        h = gb[np.clip(gy, 0, gb.shape[0] - 1)[:, None], np.clip(gx, 0, gb.shape[1] - 1)[None]]
        a = []
        po = []
        sg = []
        for n, k in enumerate(bi[i, j]):
            o = B[k]
            cr, cg, cb = o['col']
            if cg > max(cr, cb) * 1.02 or o['gr'] > 0.06:
                o['col'] = [(104, 99, 94), (88, 84, 80), (118, 106, 94), (76, 76, 79), (132, 124, 114), (96, 86, 76)][k % 6]
            z = o['z']
            e = max(1.9, o['e'])
            p = max(o['p'], e)
            kd = K[k]
            if kd == 0 and not o['flat']:
                e = min(max(e, 2.5), 6.4)
                p = min(max(p, e + 0.9), e + 4.6)
            a += [
                round((o['x'] - ua) * 20),
                round((o['y'] - vb) * 20),
                round(((o['th'] + np.pi) % (2 * np.pi) - np.pi) * 10000),
                round(z * 100),
                round(e * 100),
                round(p * 100),
                o['flat'] | len(o['r']) << 1 | kd << 4 | int(FR[k]) << 8 | (1 if NR[k] < 70 else 0) << 10,
                o['col'][0] | o['col'][1] << 8 if o['col'][1] < 128 else o['col'][0] | (o['col'][1] - 256) << 8,
                o['col'][2],
            ]
            for r in o['r']:
                a += [round(r[0] * 50), round(r[1] * 50), round(r[2] * 50), round(r[3] * 50), r[4] | r[5] << 1]
            if o['poly'] is not None:
                po.append([n, [round(float(q) * 10) for q in o['poly'].ravel()]])
            if k in SB:
                sg.append([n, SB[k][:14]])
        m = np.where((ti == i) & (tj == j))[0]
        if len(m) > 5200:
            f = len(m) / 5200
            m = rng.choice(m, 5200, replace=False)
            rr = np.minimum(T['r'][m] * np.sqrt(f) ** 0.8, 7)
        else:
            rr = T['r'][m]
        p = T['p'][m]
        y0 = (NY - 1 - j) * 256
        mk = np.zeros((256, 256, 3), 'u1')
        mk[..., 1] = wat[y0 : y0 + 256, i * 256 : i * 256 + 256][::-1] * 255
        mk[..., 2] = marsh[y0 : y0 + 256, i * 256 : i * 256 + 256][::-1] * 255
        mk[..., 0] = veg[y0 : y0 + 256, i * 256 : i * 256 + 256][::-1]
        js = dict(
            g=b64(np.round(h * 100), '<i2'),
            b=b64(a, '<i2'),
            n=len(bi[i, j]),
            t=b64(np.c_[(p[:, 0] - ua) * 60, (vb - p[:, 1]) * 60].round().clip(0, 65535), '<u2'),
            th=b64(np.clip(T['z'][m] * 6, 0, 255), 'u1'),
            tr=b64(np.clip(rr * 30, 0, 255), 'u1'),
            tc=b64(T['col'][m], 'u1'),
            ts=b64(T['sp'][m], 'u1'),
        )
        if po:
            js['p'] = po
        if sg:
            js['s'] = sg
        if mk.any():
            js['m'] = base64.b64encode(cv2.imencode('.png', mk, [16, 9])[1]).decode()
        s = json.dumps(js, separators=(',', ':'), ensure_ascii=False)
        open(f'{OUT}/{i}_{j}.json', 'w').write(s)
        tot += len(s)
        idx[f'{i}_{j}'] = [len(bi[i, j]), len(m), round(float(mk[..., 1].mean() / 255), 2)]
        im = np.load(f'naip/{i}_{j}.npy')[..., 2::-1]
        cv2.imwrite(f'{OUT}/{i}_{j}.jpg', im, [1, 64])
        tot += os.path.getsize(f'{OUT}/{i}_{j}.jpg')
print('MB', tot / 1e6)
json.dump(idx, open('idx.json', 'w'))
