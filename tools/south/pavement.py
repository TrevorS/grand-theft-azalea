# Real pavement for the south side. Road surface from the county's curb lines, widened by OpenStreetMap where a road is newer;
# lots, lanes, driveways and sidewalks around it; and for every street its width, lanes, mouths and who stops.
from frame import *
import pickle, shapely, cv2, collections, sys, time
from shapely import Polygon, LineString, Point, box

t0 = time.time()
P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
D = pickle.load(open('net.pkl', 'rb'))
B = pickle.load(open('bld.pkl', 'rb'))
C = pickle.load(open('cty.pkl', 'rb'))
E = D['E']
N = D['N']
MIL = D['MIL']
shapely.prepare(MIL)
uv = lambda g: shapely.transform(
    g, lambda a: np.stack([(a[:, 0] - sq.x) * c_ - (a[:, 1] - sq.y) * s_, (a[:, 0] - sq.x) * s_ + (a[:, 1] - sq.y) * c_], 1)
)
cty = {t: [uv(p[0]) for p in C['pave'] if p[1]['TYPE'] == t] for t in ('ROAD', 'ALLEY', 'MEDIAN', 'ISLAND')}
parts = lambda g: [q for q in shapely.get_parts(g) if q.geom_type == 'Polygon' and q.area > 0.3] if g is not None else []
line = lambda n: LineString([P[q] for q in n if q in P])
ln_ = [LineString([p[:2] for p in e['p']]) for e in E]
sv = []
drv = []
walk = []
cross = []
lot = []
space = []
deck = []
for n, t in W.values():
    m = [q for q in n if q in P]
    h = t.get('highway')
    if len(m) < 2:
        continue
    if h == 'service' and t.get('service') == 'driveway':
        drv.append(line(m).buffer(1.45, cap_style='flat'))
    elif h == 'service' and t.get('service') == 'drive-through':
        sv.append(line(m).buffer(1.8))
    elif h == 'footway' and t.get('footway') == 'sidewalk':
        walk.append(line(m))
    elif h == 'footway' and t.get('footway') == 'crossing':
        cross.append((line(m), t.get('crossing:markings') or t.get('crossing') or ''))
    elif h in ('footway', 'pedestrian') and t.get('bridge') is None:
        walk.append(line(m))
    if len(m) > 3 and m[0] == m[-1]:
        a = t.get('amenity')
        g = lambda: Polygon([P[q] for q in m]).buffer(0)
        if a == 'parking' and t.get('parking') not in ('multi-storey', 'underground', 'rooftop', 'street_side', 'lane'):
            lot.append(g())
        elif a == 'parking_space':
            space.append(g())
for m, t in R.values():
    if t.get('amenity') == 'parking' and t.get('parking') not in ('multi-storey', 'underground', 'rooftop'):
        ls = [
            line(W[r][0])
            for ty, r, ro in m
            if ty == 'way' and r in W and ro != 'inner' and len([q for q in W[r][0] if q in P]) > 1
        ]
        if ls:
            lot += [g for g in shapely.polygonize([shapely.union_all(ls)]).geoms]
bb = []
for o in B:
    c, s = np.cos(o['th']), np.sin(o['th'])
    if o['poly'] is not None:
        q = np.array(o['poly']).reshape(-1, 2)
        bb.append(Polygon(q + [o['x'], o['y']]).buffer(0))
        continue
    bb.append(
        shapely.union_all(
            [
                Polygon(
                    [
                        (
                            o['x'] + (r[0] + a * r[2]) * c - (r[1] + b * r[3]) * s,
                            o['y'] + (r[0] + a * r[2]) * s + (r[1] + b * r[3]) * c,
                        )
                        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                    ]
                )
                for r in o['r']
            ]
        )
    )
tr = lambda L: (L, shapely.STRtree(L))
X = {
    k: tr(v)
    for k, v in dict(
        ROAD=cty['ROAD'],
        ALLEY=cty['ALLEY'],
        ISLE=cty['MEDIAN'] + cty['ISLAND'],
        sv=sv,
        drv=drv,
        walk=walk,
        lot=lot,
        space=space,
        bld=bb,
        net=ln_,
    ).items()
}


def clip(g, b):
    if b.contains_properly(g):
        return g
    try:
        r = shapely.clip_by_rect(g, *b.bounds)
        if r.is_valid:
            return r
    except shapely.errors.GEOSException:
        pass
    return shapely.intersection(shapely.make_valid(g), b)


def near(k, b, clip_=True):
    L, T = X[k]
    q = T.query(b, predicate='intersects')
    return [clip(L[i], b) for i in q] if clip_ else [int(i) for i in q]


nx = cv2.INTER_LINEAR
S = 4  # raster: 4 cells a metre, for measuring


def ras(gs, x0, y0, n):
    M = np.zeros((n, n), 'u1')
    for q in gs:
        cv2.fillPoly(
            M,
            [np.round((np.array(r.coords) - [x0, y0]) * S * 16 - 8).astype(np.int32) for r in [q.exterior, *q.interiors]],
            1,
            shift=4,
        )
    return M


TL_ = {}


def pg(g):
    L = []

    def f(q):
        for r in shapely.get_parts(q):
            if r.geom_type == 'Polygon':
                if r.area > 0.02:
                    L.append(r if r.is_valid else None) if r.is_valid else f(shapely.make_valid(r))
            elif r.geom_type in ('MultiPolygon', 'GeometryCollection'):
                f(r)

    f(g)
    return L


def U(gs):
    L = [q for g in gs for q in pg(g)]
    return shapely.union_all(L, grid_size=0.01) if L else Polygon()


def F(a, b):
    if a.geom_type == 'GeometryCollection':
        a = U([a])
    if b.geom_type == 'GeometryCollection':
        b = U([b])
    if a.is_empty or b.is_empty:
        return a
    return U([shapely.difference(a, b, grid_size=0.01)])


MG = 40
for i in range(NX):
    for j in range(NY):
        x0, y1 = U0 + i * TS, V1 - j * TS
        b = box(x0 - MG, y1 - TS - MG, x0 + TS + MG, y1 + (MG if j else 0))
        isl = U(near('ISLE', b))
        road = F(U(near('ROAD', b)), isl)
        eb = near('net', b, 0)
        br = []
        fill = []
        ser = []
        keep = []
        g0 = road.buffer(1.2)
        for q in eb:
            e = E[q]
            l = clip(ln_[q], b)
            if l.is_empty or l.length < 0.01:
                continue
            if e['b']:
                br.append(l.buffer(e['w'] / 2 + 1.2, cap_style='flat'))
                continue
            keep.append(l)
            if e['k'] >= 1:
                for s in shapely.get_parts(l.difference(g0)):
                    if s.length > 9:
                        fill.append(s.buffer(e['w'] / 2, cap_style='round'))
            elif e['sv'] == 'alley':
                ser.append(l.buffer(1.9))
            else:
                ser.append(l.buffer(e['w'] / 2))
        if fill:
            road = F(U([road] + fill).buffer(1.5, join_style='mitre').buffer(-1.5, join_style='mitre'), isl)
        if br:
            road = F(road, F(U(br), U([l.buffer(6) for l in keep])))
        if MIL.intersects(b):
            m = U([clip(MIL, b)])
            inn = U([shapely.intersection(road, m, grid_size=0.01)])
            road = F(road, m)
            if keep:
                road = U([road, shapely.intersection(inn, U([l.buffer(16) for l in keep]), grid_size=0.01)])
        al = U(near('ALLEY', b) + ser + near('sv', b))
        bl = U(near('bld', b))
        # soften the inner corners where a lane meets a street, the way a curb return does
        ser_ = F(F(F(U([al, road]).buffer(2.2).buffer(-2.2), isl), road), bl)
        lt = F(F(F(U(near('lot', b)), road), ser_), bl)
        TL_[i, j] = dict(road=road, ser=ser_, lot=lt, isl=isl, bld=bl)
    print(i, round(time.time() - t0), flush=True)
pickle.dump(TL_, open('pave0.pkl', 'wb'))
