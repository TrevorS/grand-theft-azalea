"""Names for the GPS search, and the far-view photo."""

# names you can search for in the car, and the low-res ground photo for the far view
from frame import *
import json, pickle, cv2, collections

s = open('tiles.py').read()
ns2 = {}
exec(s[: s.index('# ---- write')], ns2)
B, SB, K = ns2['B'], ns2['SB'], ns2['K']
o = []
seen = collections.Counter()
for i, L in SB.items():
    for n in L[:3]:
        if n in ns2['OK'].values():
            continue
        if seen[n]:
            continue
        seen[n] += 1
        o.append([n, round(B[i]['x']), round(B[i]['y'])])
for n, t in ns2['NT'].items():
    if t.get('name') and t.get('place') in ('neighbourhood', 'suburb', 'hamlet', 'quarter', 'village', 'town') and n in ns2['P']:
        p = ns2['P'][n]
        if U0 < p[0] < U1 and V0 < p[1] < V1:
            o.append([t['name'], round(p[0]), round(p[1]), 1])
for w, (n, t) in ns2['W'].items():
    if (
        t.get('name')
        and (
            t.get('leisure') in ('park', 'golf_course', 'stadium', 'pitch', 'nature_reserve')
            or t.get('landuse') == 'cemetery'
            or t.get('place') in ('neighbourhood', 'suburb')
            or t.get('amenity') in ('university', 'college', 'hospital', 'library', 'school')
        )
        and len(n) > 3
    ):
        p = np.array([ns2['P'][q] for q in n if q in ns2['P']]).mean(0)
        if U0 < p[0] < U1 and V0 < p[1] < V1 and not seen[t['name']]:
            seen[t['name']] += 1
            o.append([t['name'], round(float(p[0])), round(float(p[1])), 1 if t.get('place') else 2])
json.dump(o, open(OUT + '/places.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(o), [x for x in o if len(x) > 3][:90])
ph = np.zeros((TS * NY // 4, TS * NX // 4, 3), 'u1')
for i in range(NX):
    for j in range(NY):
        ph[j * 256 : j * 256 + 256, i * 256 : i * 256 + 256] = cv2.resize(
            np.load(f'naip/{i}_{j}.npy')[..., 2::-1], (256, 256), interpolation=cv2.INTER_AREA
        )
m = np.load('mask.npz')
w = m['w'][::-1] > 0
ph[w] = (ph[w] * 0.35 + np.array([46, 52, 40]) * 0.65).astype('u1')
cv2.imwrite(OUT + '/far.jpg', cv2.resize(ph, (3328, 3072)), [1, 74])
