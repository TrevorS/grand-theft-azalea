import json, glob, os, shutil, pickle, base64, collections, numpy as np, shapely
from frame import *

O = '../repo/data/so/'
t = 0
Q = pickle.load(open('bk.pkl', 'rb'))
B = Q['B']
P, W, NT, R = pickle.load(open('osm.pkl', 'rb'))
bi = collections.defaultdict(list)
for i, o in enumerate(B):
    bi[int((o['x'] - U0) // TS), int((V1 - o['y']) // TS)].append(i)
# corrections by hand and from the map: [style, kind, name]
FX = {
    42414: (21, 3, None),
    32533: (23, 5, 'Jenkins High School'),
    57102: (23, 5, 'Student Union'),
    49129: (14, 2, None),
    19114: (26, 2, None),
}
pk = [
    shapely.Polygon([P[q] for q in n if q in P]).buffer(0)
    for n, t_ in W.values()
    if t_.get('parking') == 'multi-storey' and len([q for q in n if q in P]) > 3
]
tr = shapely.STRtree([shapely.Point(o['x'], o['y']) for o in B])
for g in pk:
    for i in tr.query(g, predicate='contains'):
        if B[i]['area'] > 1500:
            FX[int(i)] = (27, 3, None)
print('decks', [i for i, v in FX.items() if v[0] == 27])
# shops face the paving their customers park on
import cv2


def paved(k, x, y, cache={}):
    if k not in cache:
        cache.clear()
        D = np.frombuffer(base64.b64decode(json.load(open(f'surf/{k[0]}_{k[1]}.json'))['s']), '<i2')
        M = np.zeros((TS, TS), 'u1')
        q = 0
        while q < len(D):
            c, n = int(D[q]), int(D[q + 1])
            q += 2
            L = []
            for _ in range(n):
                m = int(D[q])
                L.append(D[q + 1 : q + 1 + 2 * m].reshape(-1, 2).astype('i4') * 16 // 20)
                q += 1 + 2 * m
            cv2.fillPoly(M, L, int(c) + 1, shift=4)
        cache[k] = M
    M = cache[k]
    a = int(x - (U0 + k[0] * TS))
    b = int(V1 - k[1] * TS - y)
    return M[b, a] if 0 <= a < TS and 0 <= b < TS else 0


G2 = np.load('ground2.npy')
MP = shapely.Polygon(json.load(open('mall.json'))).buffer(0)
ML = 6.1


def level(k, g):
    # a flat floor under the mall
    n = 0
    for b in range(129):
        for a in range(129):
            x, y = U0 + k[0] * TS + a * 8, V1 - k[1] * TS - b * 8
            if abs(x - 255) > 290 or abs(y + 7893) > 300:
                continue
            d = MP.distance(shapely.Point(x, y))
            w = 1 if d < 9 else max(0, 1 - (d - 9) / 22)
            if w:
                g[b * 129 + a] = round(g[b * 129 + a] * (1 - w) + ML * 100 * w)
                n += 1
    return n


turned = 0
GONE = set(json.load(open('gone.json'))[0]) | {
    19114,
    49129,
    10796,
    43473,
    43480,
    43489,
    49933,
    49932,
}  # SPOT: rebuilt by hand in spots.js
exec(open('dress.py').read())
for f in glob.glob('surf/*.json'):
    k = os.path.basename(f)
    i, j = map(int, k[:-5].split('_'))
    d = json.load(open('../nb/out/so/' + k))
    d['v'] = json.load(open(f))
    y = np.frombuffer(base64.b64decode(d['v']['y']), 'u1').reshape(-1, 5).copy()
    assert len(y) == d['n'], (k, len(y), d['n'])
    for n, q in enumerate(bi[i, j]):
        if q in FX:
            y[n, 0], y[n, 4] = FX[q][:2]
            if FX[q][2]:
                d['s'] = [s for s in d.get('s', []) if s[0] != n] + [[n, [FX[q][2]]]]
    if GONE & set(bi[i, j]):
        bs = np.frombuffer(base64.b64decode(d['b']), '<i2').copy()
        q = 0
        for n in range(d['n']):
            nr = (int(bs[q + 6]) >> 1) & 7
            if bi[i, j][n] in GONE:
                bs[q + 3] = bs[q + 4] = bs[q + 5] = -3000
                bs[q + 9 : q + 9 + 5 * nr] = 0
            q += 9 + 5 * nr
        d['b'] = base64.b64encode(bs.tobytes()).decode()
    if any(y[:, 0] >= 10):
        bs = np.frombuffer(base64.b64decode(d['b']), '<i2').copy()
        q = 0
        for n in range(d['n']):
            fl = int(bs[q + 6])
            nr = (fl >> 1) & 7
            if y[n, 0] >= 10 and nr:
                o = B[bi[i, j][n]]
                c, s_1 = np.cos(o['th']), np.sin(o['th'])
                R_ = np.array([r[:4] for r in o['r']], float)
                best = None
                for fr, (ax, sg) in enumerate(((0, 1), (0, -1), (1, 1), (1, -1))):
                    e = max(sg * r[ax] + r[2 + ax] for r in R_)
                    m = (min(r[1 - ax] - r[3 - ax] for r in R_) + max(r[1 - ax] + r[3 - ax] for r in R_)) / 2
                    w = max(r[1 - ax] + r[3 - ax] for r in R_) - m
                    sc = 0
                    for t in (-0.7, -0.35, 0, 0.35, 0.7):
                        for dd, wt in ((4, 1), (8, 1.2), (14, 1), (22, 0.6)):
                            p = [0, 0]
                            p[ax] = sg * (e + dd)
                            p[1 - ax] = m + w * t
                            x_, y_ = o['x'] + p[0] * c - p[1] * s_1, o['y'] + p[0] * s_1 + p[1] * c
                            v_ = paved((i, j), x_, y_)
                            sc += wt * (1.0 if v_ == 3 else 0.55 if v_ == 2 else 0.5 if v_ == 1 else 0)
                    sc *= 0.75 + 0.25 * min(1, w / 8)
                    sc += 0.8 if fr == (fl >> 8 & 3) else 0
                    if best is None or sc > best[0]:
                        best = (sc, fr)
                if bi[i, j][n] == 19114:
                    best = (99, 1)  # this one is known by its Victory Drive side
                if best[1] != (fl >> 8 & 3):
                    turned += 1
                    bs[q + 6] = (fl & ~(3 << 8)) | best[1] << 8
            q += 9 + 5 * nr
        d['b'] = base64.b64encode(bs.tobytes()).decode()
    if i == 5 and j in (6, 7) or (i == 4 and j in (6, 7)):
        g = np.frombuffer(base64.b64decode(d['g']), '<i2').copy()
        if level((i, j), g):
            d['g'] = base64.b64encode(g.tobytes()).decode()
    if 42414 in bi[i, j]:
        d['mall'] = {'i': bi[i, j].index(42414)}
        print('mall in', k)
    dress((i, j), d)
    d['v']['y'] = base64.b64encode(y.tobytes()).decode()
    z = json.load(open('yard/' + k))
    if z:
        d['y2'] = z
    json.dump(d, open(O + k, 'w'), separators=(',', ':'), ensure_ascii=False)
    t += os.path.getsize(O + k)
if os.path.exists('net_new.json'):
    shutil.copy('net_new.json', O + 'net.json')
print('tiles MB', os.path.getsize(O + k) / 1e6, 'turned', turned)

print(dict(stat))
