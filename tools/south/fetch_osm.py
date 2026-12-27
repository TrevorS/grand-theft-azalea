"""Streets, water, docks, railroads and the rest from the OpenStreetMap API."""

from frame import *
import requests, xml.etree.ElementTree as ET, pickle, time

N = {}
W = {}
NT = {}
R = {}
S = requests.Session()
S.headers['User-Agent'] = 'savannah-city-hobby/1.0'


def get(b, d=0):
    for k in range(4):
        r = S.get('https://api.openstreetmap.org/api/0.6/map?bbox=%f,%f,%f,%f' % b, timeout=180)
        if r.status_code in (200, 400):
            break
        time.sleep(15 * (k + 1))
    if r.status_code == 400:
        x0, y0, x1, y1 = b
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        [get(q, d + 1) for q in ((x0, y0, xm, ym), (xm, y0, x1, ym), (x0, ym, xm, y1), (xm, ym, x1, y1))]
        return
    t = ET.fromstring(r.content)
    for n in t.iter('node'):
        N[n.get('id')] = (float(n.get('lon')), float(n.get('lat')))
        tg = {k.get('k'): k.get('v') for k in n.findall('tag')}
        if tg:
            NT[n.get('id')] = tg
    for w in t.iter('way'):
        W[w.get('id')] = ([k.get('ref') for k in w.findall('nd')], {k.get('k'): k.get('v') for k in w.findall('tag')})
    for w in t.iter('relation'):
        R[w.get('id')] = (
            [(m.get('type'), m.get('ref'), m.get('role')) for m in w.findall('member')],
            {k.get('k'): k.get('v') for k in w.findall('tag')},
        )
    print([round(q, 3) for q in b], len(N), len(W), flush=True)
    time.sleep(1)


nx = ny = 5
dx, dy = (LL[2] - LL[0]) / nx, (LL[3] - LL[1]) / ny
for i in range(nx):
    for j in range(ny):
        get((LL[0] + i * dx, LL[1] + j * dy, LL[0] + (i + 1) * dx, LL[1] + (j + 1) * dy))
k = list(N)
u, v = ll2uv([N[i][0] for i in k], [N[i][1] for i in k])
P = {i: (round(float(a), 2), round(float(b), 2)) for i, a, b in zip(k, u, v)}
pickle.dump((P, W, NT, R), open('osm.pkl', 'wb'))
print('done', len(P), len(W), flush=True)
