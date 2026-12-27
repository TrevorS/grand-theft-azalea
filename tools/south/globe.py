"""Paints the map on the Globe tank, from Natural Earth."""

import json, numpy as np, cv2

T = json.load(open('/tmp/wa/package/land-50m.json'))
s, t = T['transform']['scale'], T['transform']['translate']
A = [np.cumsum(np.array(a), 0) * s + t for a in T['arcs']]
W, H = 1536, 768
yy = np.linspace(-1, 1, H)[:, None, None]
im = np.clip(np.array([138, 84, 28.0]) * (1.12 - 0.35 * np.abs(yy)), 0, 255) * np.ones((1, W, 1))


def ring(r):
    p = np.vstack([A[i] if i >= 0 else A[~i][::-1] for i in r])
    d = np.diff(p[:, 0])
    p[1:, 0] -= np.cumsum(np.where(d > 180, 360, np.where(d < -180, -360, 0)))
    if abs(p[-1, 0] - p[0, 0]) > 180:
        p = np.vstack([p, [p[-1, 0], -90], [p[0, 0], -90]])
    return p


m = np.zeros((H, W), 'u1')
gs = T['objects']['land']
gs = gs.get('geometries', [gs])
for q in gs:
    for poly in (q['arcs'] if q['type'] == 'MultiPolygon' else [q['arcs']]):
        R = [ring(r) for r in poly]
        for o in (-360, 0, 360):
            cv2.fillPoly(
                m,
                [np.round(np.c_[(p[:, 0] + 180 + o) / 360 * W, (90 - p[:, 1]) / 180 * H] * 8).astype(np.int32) for p in R],
                255,
                cv2.LINE_AA,
                3,
            )
rng = np.random.default_rng(4)
fb = lambda sc: cv2.resize(
    cv2.GaussianBlur(rng.random((H // sc, W // sc)).astype('f4'), (0, 0), 1.6), (W, H), interpolation=cv2.INTER_CUBIC
)
n = fb(12) * 0.6 + fb(5) * 0.4
n = (n - n.min()) / (n.max() - n.min())
lat = np.abs(90 - np.arange(H) / H * 180)[:, None]
gr, sd, tn = np.array([52, 112, 66.0]), np.array([112, 168, 196.0]), np.array([70, 120, 130.0])
ds = (np.exp(-(((lat - 23) / 9) ** 2)) * np.clip(n * 1.7 - 0.2, 0, 1))[..., None]
land = gr * (1 - ds) + sd * ds
hi = np.clip((lat - 48) / 18, 0, 1)[..., None]
land = land * (1 - hi * 0.7) + tn * hi * 0.7
ice = np.clip((lat - 64) / 6, 0, 1)[..., None]
land = land * (1 - ice) + np.array([244, 240, 236.0]) * ice
land = land * (0.75 + 0.5 * n)[..., None]
f = m[..., None] / 255.0
o = im * (1 - f) + land * f
c = (np.clip((fb(16) * 0.55 + fb(6) * 0.45 - 0.53) * 7, 0, 1) * 0.55 * (lat < 74))[..., None]
o = o * (1 - c) + 245 * c
cv2.imwrite('../../img/globe.jpg', np.clip(o, 0, 255).astype('u1'), [1, 82])
cv2.imwrite('../mon/gl.jpg', cv2.resize(np.clip(o, 0, 255).astype('u1'), (600, 300)))
