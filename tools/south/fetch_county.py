# County layers for the south area: pavement, footprints, parcel facts (no owners, addresses or prices), speed limits
from frame import *
import requests, pickle, shapely, concurrent.futures as cf, sys, time

B = 'https://pub.sagis.org/arcgis/rest/services/'
cs = [uv2xy(u, v) for u in (U0, U1) for v in (V0, V1)]
X = [c[0] for c in cs]
Y = [c[1] for c in cs]
AREA = shapely.Polygon([uv2xy(U0 - 40, V0 - 40), uv2xy(U1 + 40, V0 - 40), uv2xy(U1 + 40, V1 + 40), uv2xy(U0 - 40, V1 + 40)])


def poly(g):
    if 'paths' in g:
        return shapely.MultiLineString([p for p in g['paths'] if len(p) > 1])
    P = [shapely.Polygon(r) for r in g['rings'] if len(r) > 3]
    if not P:
        return None
    o = [r for r in g['rings'] if len(r) > 3]
    sgn = lambda r: sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(r, r[1:]))
    ex = [r for r in o if sgn(r) > 0]
    ho = [r for r in o if sgn(r) <= 0]
    if not ho:
        q = shapely.MultiPolygon([shapely.Polygon(r) for r in ex])
    elif len(ex) == 1:
        q = shapely.Polygon(ex[0], ho)
    else:
        q = shapely.difference(
            shapely.union_all([shapely.make_valid(shapely.Polygon(r)) for r in ex]),
            shapely.union_all([shapely.make_valid(shapely.Polygon(r)) for r in ho]),
        )
    return shapely.make_valid(q)


def cell(L, F, e, d=0):
    for t in range(4):
        try:
            r = requests.post(
                B + L + '/query',
                data={
                    'f': 'json',
                    'where': '1=1',
                    'geometry': ','.join(map(str, e)),
                    'geometryType': 'esriGeometryEnvelope',
                    'inSR': 32617,
                    'spatialRel': 'esriSpatialRelIntersects',
                    'outFields': 'OBJECTID' + (',' + F if F else ''),
                    'returnGeometry': 'true',
                    'outSR': 32617,
                    'geometryPrecision': 2,
                },
                timeout=120,
            ).json()
            if 'features' in r:
                break
        except Exception as x:
            r = {'e': str(x)}
        time.sleep(2)
    else:
        print('fail', L, e, str(r)[:150])
        return []
    if r.get('exceededTransferLimit') and d < 5:
        a, b, c, f = e
        m, n = (a + c) / 2, (b + f) / 2
        return sum((cell(L, F, q, d + 1) for q in ((a, b, m, n), (m, b, c, n), (a, n, m, f), (m, n, c, f))), [])
    return r['features']


def get(L, F, st):
    E = [
        (x, y, x + st, y + st)
        for x in np.arange(min(X) - 40, max(X) + 40, st)
        for y in np.arange(min(Y) - 40, max(Y) + 40, st)
        if AREA.intersects(shapely.box(x, y, x + st, y + st))
    ]
    O = {}
    with cf.ThreadPoolExecutor(4) as ex:
        for fs in ex.map(lambda e: cell(L, F, e), E):
            for f in fs:
                a = f['attributes']
                if a['OBJECTID'] not in O and f.get('geometry'):
                    O[a['OBJECTID']] = (poly(f['geometry']), {k: v for k, v in a.items() if k != 'OBJECTID'})
    o = [q for q in O.values() if q[0] is not None and q[0].intersects(AREA)]
    print(L, len(E), 'cells', len(o), flush=True)
    return o


R = {
    'pave': get('GISDay/GIS_Day_Intro_Class/MapServer/3', 'TYPE,UpdateYear', 3000),
    'bld': get('OpenData/Community/MapServer/8', '', 1500),
    'parcel': get('OpenData/Parcels/MapServer/27', 'Property_Use,YearBuilt,Commercial_Cat,Acres,Land_Use_1,Nbhd_Code_BOA', 1500),
    'road': get('OpenData/Transportation/MapServer/1', 'FULLNAME,RD_CLASS,SpeedLimit,ONEWAY', 3000),
    'zone': get('OpenData/Boundaries/MapServer/4', 'ZONE', 4000),
}
pickle.dump(R, open('cty.pkl', 'wb'))
from collections import Counter

for k, v in R.items():
    print('==', k, len(v))
    for f in (v[0][1] if v else {}):
        print('  ', f, Counter(str(q[1][f]) for q in v).most_common(24))
