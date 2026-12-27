"""The town-grid frame every script shares: u runs east along the streets, v north, in metres from the middle of Monterey Square."""

import numpy as np
from pyproj import Transformer
import os
from types import SimpleNamespace

# the middle of Monterey Square in UTM zone 17N, and the 17 degree turn of the streets
sq = SimpleNamespace(x=491051.8646125655, y=3548350.3251524973)
c_, s_ = np.cos(np.radians(17)), np.sin(np.radians(17))
OUT = os.environ.get('OUT', '../../data/so')
os.makedirs(OUT, exist_ok=True)
TU = Transformer.from_crs(4326, 32617, always_xy=True)
TL = Transformer.from_crs(32617, 4326, always_xy=True)
U0, V1, TS, NX, NY = -5120, -780, 1024, 13, 12
U1, V0 = U0 + TS * NX, V1 - TS * NY


def ll2uv(lo, la):
    x, y = TU.transform(lo, la)
    x = np.asarray(x) - sq.x
    y = np.asarray(y) - sq.y
    return x * c_ - y * s_, x * s_ + y * c_


def uv2xy(u, v):
    return sq.x + u * c_ + v * s_, sq.y - u * s_ + v * c_


_c = [TL.transform(*uv2xy(u, v)) for u in (U0, U1) for v in (V0, V1)]
LL = (min(p[0] for p in _c), min(p[1] for p in _c), max(p[0] for p in _c), max(p[1] for p in _c))
