"""USDA NAIP 2025 aerial photos, resampled to the town grid, one array per tile."""

from frame import *
import requests, rasterio, cv2, os, time
from rasterio.windows import from_bounds
from rasterio.crs import CRS
import concurrent.futures as cf

os.makedirs('naip', exist_ok=True)
bb = ','.join('%.4f' % x for x in LL)
r = requests.get(
    f'https://planetarycomputer.microsoft.com/api/stac/v1/search?collections=naip&bbox={bb}&limit=100&datetime=2025-01-01/2025-12-31',
    timeout=60,
).json()
t0 = [0, '']


def tok():
    if time.time() - t0[0] > 1500:
        t0[1] = requests.get('https://planetarycomputer.microsoft.com/api/sas/v1/token/naip', timeout=60).json()['token']
        t0[0] = time.time()
    return t0[1]


F = sorted(r['features'], key=lambda f: (f['id'][:2] != 'ga', f['id']))
print(len(F), flush=True)
import json


def tile(ij):
    i, j = ij
    fn = f'naip/{i}_{j}.npy'
    if os.path.exists(fn):
        return
    ua, vb = U0 + i * TS, V1 - j * TS
    uu, vv = np.meshgrid(ua + np.arange(TS) + 0.5, vb - np.arange(TS) - 0.5)
    X, Y = uv2xy(uu, vv)
    B = (X.min() - 4, Y.min() - 4, X.max() + 4, Y.max() + 4)
    k = 1 / 0.6
    W = int((B[2] - B[0]) * k)
    H = int((B[3] - B[1]) * k)
    O = np.zeros((4, H, W), 'u1')
    lo, la = TL.transform([B[0], B[2], B[0], B[2]], [B[1], B[1], B[3], B[3]])
    for f in F:
        q = f['bbox']
        if q[0] > max(lo) or q[2] < min(lo) or q[1] > max(la) or q[3] < min(la):
            continue
        for a in range(4):
            try:
                with rasterio.open(f['assets']['image']['href'] + '?' + tok()) as d:
                    A = d.read(
                        [1, 2, 3, 4],
                        window=from_bounds(*B, d.transform),
                        boundless=True,
                        out_shape=(4, H, W),
                        resampling=rasterio.enums.Resampling.average,
                    )
                    break
            except Exception as e:
                print(fn, str(e)[:120], flush=True)
                time.sleep(3)
                A = None
        if A is None:
            continue
        m = (A[:3].max(0) > 0) & (O[:3].max(0) == 0)
        O[:, m] = A[:, m]
        if (O[:3].max(0) > 0).mean() > 0.9995:
            break
    o = cv2.remap(
        np.moveaxis(O, 0, 2).copy(), ((X - B[0]) * k - 0.5).astype('f4'), ((B[3] - Y) * k - 0.5).astype('f4'), cv2.INTER_CUBIC
    )
    np.save(fn, o)
    print(fn, (o.max(2) > 0).mean().round(3), flush=True)


with cf.ThreadPoolExecutor(5) as ex:
    list(ex.map(tile, [(i, j) for j in range(NY) for i in range(NX)]))
print('done', flush=True)
