"""Draws the big map and adds the coarse far terrain."""

from frame import *
import pickle, cv2, shapely, json, os, base64

D = pickle.load(open('net.pkl', 'rb'))
B = pickle.load(open('bld.pkl', 'rb'))
m = np.load('mask.npz')
K = 0.375
W, H = int(TS * NX * K), int(TS * NY * K)
im = np.zeros((H, W, 3), 'u1')
im[:] = (82, 97, 90)
ph = np.zeros((TS * NY // 4, TS * NX // 4, 3), 'u1')
for i in range(NX):
    for j in range(NY):
        ph[j * 256 : j * 256 + 256, i * 256 : i * 256 + 256] = cv2.resize(
            np.load(f'naip/{i}_{j}.npy')[..., 2::-1], (256, 256), interpolation=cv2.INTER_AREA
        )
g = ph[..., 1].astype('f4')
t = cv2.resize(cv2.GaussianBlur(g, (0, 0), 2), (W, H))
im = np.clip(im * (0.62 + t[..., None] / 255 * 0.9), 0, 255).astype('u1')
r = lambda a: cv2.resize(a[::-1], (W, H), interpolation=cv2.INTER_LINEAR)
im[r(m['m'] * 255) > 127] = (96, 124, 118)
w = r(m['w'] * 255) > 127
im[w] = (132, 104, 62)
SH = 3
s = 1 << SH
P = lambda p: np.round(np.c_[(np.array(p)[:, 0] - U0) * K, (V1 - np.array(p)[:, 1]) * K] * s).astype(np.int32)
for o in B:
    C, S = np.cos(o['th']), np.sin(o['th'])
    qs = (
        [o['poly'] + [o['x'], o['y']]]
        if o['poly'] is not None
        else [
            np.array(
                [
                    [
                        o['x'] + (a[0] + i * a[2]) * C - (a[1] + j * a[3]) * S,
                        o['y'] + (a[0] + i * a[2]) * S + (a[1] + j * a[3]) * C,
                    ]
                    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
            )
            for a in o['r']
        ]
    )
    for q in qs:
        cv2.fillPoly(im, [P(q)], (143, 168, 179) if o['area'] < 700 else (124, 160, 190), cv2.LINE_AA, SH)
for ps in (0, 1):
    for k in (0, 1, 1.5, 2, 3, 4):
        for e in D['E']:
            if e['k'] != k:
                continue
            c = (
                (56, 64, 58)
                if not ps
                else {
                    0: (170, 180, 178),
                    1: (214, 226, 228),
                    1.5: (220, 236, 240),
                    2: (190, 232, 255),
                    3: (140, 205, 250),
                    4: (110, 185, 248),
                }[k]
            )
            w = max(1, round((e['w'] + (1 if k else 0)) * K * (1.15 if k else 0.8)) + (0 if ps else 2))
            if ps == 0 and k < 1:
                continue
            cv2.polylines(im, [P([p[:2] for p in e['p']])], 0, c, w, cv2.LINE_AA, SH)
cv2.imwrite(OUT + '/map.jpg', im, [1, 80])
print(im.shape, os.path.getsize(OUT + '/map.jpg') / 1e6)
G = np.load('ground2.npy')
g = cv2.resize(G, (NX * TS // 32, NY * TS // 32), interpolation=cv2.INTER_AREA)[::-1]
N = json.load(open(OUT + '/net.json'))
N['far'] = base64.b64encode(np.round(g * 100).astype('<i2').tobytes()).decode()
N['tiles'] = json.load(open('idx.json'))
N['ext'] = [U0, V1, TS, NX, NY]
json.dump(N, open(OUT + '/net.json', 'w'), separators=(',', ':'))
