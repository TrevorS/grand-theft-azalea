"""Redraw the ground between the curb and the buildings downtown.

The first version of img/ground.png guessed grass or concrete for every spot from an aerial photo, which came out as
blobs. A real block is laid out: a strip of grass along the curb, a sidewalk, then each lot's own yard. This draws that,
and leaves streets, parks, squares, walks and the riverfront alone.

    python3 lots.py BLOCK_JSON GROUND_IN ZONE_IN GROUND_OUT ZONE_OUT
"""
import json
import sys

import cv2
import numpy as np
from scipy import ndimage as nd

B, GI, ZI, GO, ZO = sys.argv[1:]
S = 4  # pixels a metre
block = json.load(open(B))
g = cv2.imread(GI)  # concrete, brick, asphalt: distance to the edge, 128 on it, 3 m from 0 to 255
z = cv2.imread(ZI)
H, W = g.shape[:2]
con, brick, asph = [g[..., i] > 127 for i in range(3)]
old = cv2.resize(z, (W, H), interpolation=cv2.INTER_LINEAR)
lot = asph & (old[..., 0] > 127)  # parking lots, as opposed to streets


def px(u, v):
    return int(round((u + 350) * S)), int(round((1268 - v) * S))


foot = np.zeros((H, W), np.int32)
for i, b in enumerate(block['b'], 1):
    for r in b['r']:
        (x0, y1), (x1, y0) = px(r[0], r[1]), px(r[2], r[3])
        foot[max(0, y0) : max(0, y1), max(0, x0) : max(0, x1)] = i
# a few streets are brick from curb to curb
wide = nd.binary_dilation(nd.binary_opening(brick, np.ones((19, 19))), np.ones((7, 7))) & brick
street = (asph & ~lot) | wide
land = ~nd.binary_closing(street, iterations=2)
lab, n = nd.label(land)
box = nd.find_objects(lab)
size = np.bincount(lab.ravel(), minlength=n + 1)
built = np.bincount(lab.ravel(), (foot > 0).ravel(), minlength=n + 1)
D = nd.distance_transform_edt(land) / S
hsh = lambda i: (np.sin(np.asarray(i) * 127.1 + 11.7) * 43758.5453) % 1
sq = np.zeros((H, W), bool)
for q in block['squares']:
    u0, v0, u1, v1 = q[1]
    (x0, y1), (x1, y0) = px(u0 - 3, v0 - 3), px(u1 + 3, v1 + 3)
    sq[max(0, y0) : y1, max(0, x0) : x1] = 1
yy, xx = np.mgrid[0:H, 0:W]
gravel = np.zeros((H, W), bool)
done = 0
for i in range(1, n + 1):
    a = size[i] / S / S
    s = box[i - 1]
    v_top = 1268 - s[0].start / S
    if a < 260 or built[i] / size[i] < 0.12 or v_top > 900:
        continue
    pad = 8
    s = tuple(slice(max(0, k.start - pad), k.stop + pad) for k in s)
    m = (lab[s] == i) & ~sq[s]
    if m.sum() < 0.6 * size[i]:
        continue
    F, d = foot[s], D[s]
    open_ = m & (F == 0)
    green = (open_ & ~con[s] & ~brick[s] & ~asph[s]).sum() / max(1, open_.sum())
    k = hsh(i)
    # the strip by the curb, cut through every few yards where people step out of cars
    strip = m & (d < 1.35)
    X, Y = xx[s] / S, yy[s] / S
    path = (((X + 40 * k) % 11.3) < 1.7) & (((Y + 23 * k) % 12.7) > 1.7) | ((Y + 23 * k) % 12.7 < 1.7) & ((X + 40 * k) % 11.3 > 1.7)
    walk = m & (d >= 1.35) & (d < 3.5)
    # a sliver between sidewalk and house is sidewalk
    walk |= open_ & nd.binary_closing(walk | (F > 0), iterations=5) & (d < 6)
    yard = open_ & ~strip & ~walk & ~(lot[s])
    # each building's own yard is whatever is nearest to it
    own = F[tuple(nd.distance_transform_edt(F == 0, return_indices=True)[1])]
    h = hsh(own * 1.37)
    near = nd.distance_transform_edt(F == 0) / S
    leafy = 0.34 + 0.5 * min(1, green * 2.5)
    kind = np.where(h < leafy, 0, np.where(h < leafy + 0.24, 1, np.where(h < leafy + 0.4, 2, 3)))
    # a path round the house in the gardens
    kind = np.where((kind == 0) & (near < 1.1), 1, kind)
    c = np.zeros(m.shape, bool)
    bk = c.copy()
    grassy = green > 0.05 or k < 0.45
    laid = k > 0.62  # brick sidewalk
    keep = brick[s] & m  # brick already mapped stays
    if grassy:
        (bk if laid else c)[strip & path] = 1
    else:
        (bk if laid else c)[strip] = 1
    (bk if laid else c)[walk] = 1
    bk[yard & (kind == 1)] = 1
    c[yard & (kind >= 2)] = 1
    c[m & (F > 0)] = 1
    gv = yard & (kind == 2)
    bk |= keep
    c &= ~keep
    con[s] = np.where(m & ~lot[s], c, con[s])
    brick[s] = np.where(m & ~lot[s], bk, brick[s])
    gravel[s] |= gv
    old[s][..., 1][m] = 0
    done += 1
print('blocks redrawn', done, 'of', n)


def sdf(m):
    e = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / S
    return np.clip(e / 3 + 0.5, 0, 1).astype(np.float32) * 255


out = np.dstack([cv2.GaussianBlur(sdf(m), (0, 0), 0.8) for m in (con, brick, asph)]).round().astype(np.uint8)
out[..., 2] = g[..., 2]
cv2.imwrite(GO, out, [16, 9])
G = np.maximum(old[..., 1], sdf(gravel) * (nd.binary_dilation(gravel, iterations=6)))
old[..., 1] = np.clip(G, 0, 255)
cv2.imwrite(ZO, cv2.resize(old, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [16, 9])
