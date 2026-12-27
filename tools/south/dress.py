# trees by street, boats at the docks, sound walls: what the street photos show (used by merge.py)
import cv2, math

N2 = pickle.load(open('net2.pkl', 'rb'))
NE = N2['E'] if isinstance(N2, dict) else N2[0]


def pts(name, step=5):
    o = []
    for e in NE:
        if str(e.get('n') or '') == name:
            p = np.array([q[:2] for q in e['p']], float)
            for a, b in zip(p, p[1:]):
                n = max(1, int(np.hypot(*(b - a)) // step))
                o += [a + (b - a) * k / n for k in range(n)]
    return np.array(o)


BL = pts('West Bluff Drive')
C_ = pickle.load(open('cty.pkl', 'rb'))
uv_ = lambda g: shapely.transform(
    g, lambda a: np.stack([(a[:, 0] - sq.x) * c_ - (a[:, 1] - sq.y) * s_, (a[:, 0] - sq.x) * s_ + (a[:, 1] - sq.y) * c_], 1)
)
VIC = pts('East Victory Drive', 8)
MED = []
for g, a in C_['pave']:
    if a['TYPE'] == 'MEDIAN':
        q = uv_(g)
        c = q.centroid
        if len(VIC) and np.hypot(*(VIC - [c.x, c.y]).T).min() < 22:
            MED.append(q)
MEDU = shapely.union_all(MED).buffer(1)
print('victory medians', len(MED), round(MEDU.area))
XT = []  # u,v,height,crown,kind
for q in MED:
    r = q.minimum_rotated_rectangle
    e = np.array(r.exterior.coords)[:4]
    if q.area < 40:
        continue
    a, b = e[1] - e[0], e[2] - e[1]
    if np.hypot(*a) < np.hypot(*b):
        a, b, e0 = b, a, e[1]
    else:
        e0 = e[0]
    L = np.hypot(*a)
    n = int(L // 17)
    m0 = e0 + b / 2
    for k in range(n):
        c = m0 + a * (k + 0.5) / n
        if q.buffer(-0.8).contains(shapely.Point(c)):
            XT.append((c[0], c[1], 8 + 1.8 * math.sin(c[0] * 3.1), 2.3, 2))
for k in range(14):
    f = k / 13
    for sd in (-1, 1):
        XT.append((2571 + 12 * f + sd * 5.6, -4968 + 156 * f, 8.2 + math.sin(k * 2.3 + sd), 2.2, 2))
for u, v in ((4636, -8563), (4641, -8565), (4647.5, -8567)):
    XT.append((u, v, 2.9, 1.5, 2))
for u, v in ((112, -7709), (116, -7713), (134, -7748), (156, -7736), (120, -7740)):
    XT.append((u, v, 6.5, 2.2, 2))
WALLS = []
tp = pts('Harry Truman Parkway', 6)
tp = tp[(tp[:, 1] > -6250) & (tp[:, 1] < -5350)]
w = []
for v in np.arange(-6240, -5355, 8):
    q = tp[abs(tp[:, 1] - v) < 6]
    if len(q):
        w.append([float(q[:, 0].max()), float(v)])
w = np.array(w)
k = np.ones(9) / 9
x = np.convolve(np.pad(w[:, 0], 4, 'edge'), k, 'valid') + 10.5
WALLS.append(np.c_[x, w[:, 1]][::-1])  # southward, so the road is on the wall's left... flipped below
WALLS = [W_[::-1] for W_ in WALLS]
rngd = np.random.default_rng(12)
PIER = []
PO, WO, NTO, RO = pickle.load(open('osm.pkl', 'rb'))
for n_, t_ in WO.values():
    if t_.get('man_made') == 'pier':
        q = [PO[a] for a in n_ if a in PO]
        if len(q) > 1:
            PIER.append((np.array(q, float), t_.get('floating') == 'yes'))
stat = collections.Counter()


def dress(k, d):
    i, j = k
    ua, vb = U0 + i * TS, V1 - j * TS
    dec = lambda a, t: np.frombuffer(base64.b64decode(d[a]), t).copy()
    t = dec('t', '<u2').reshape(-1, 2)
    h = dec('th', 'u1')
    r = dec('tr', 'u1')
    c = dec('tc', 'u1')
    sp = dec('ts', 'u1')
    P_ = np.c_[ua + t[:, 0] / 60, vb - t[:, 1] / 60]
    if len(P_):
        # Bluff Drive's oaks, and the old ones all over Isle of Hope
        ish = (P_[:, 0] > 5650) & (P_[:, 0] < 6900) & (P_[:, 1] > -9700) & (P_[:, 1] < -7500) & (sp == 0)
        if ish.any():
            D_ = np.array([np.hypot(*(BL - q).T).min() if f else 999 for q, f in zip(P_, ish)])
            lot = rngd.random(len(P_))
            near = ish & (D_ < 34) & (h > 36)
            sp[near & (lot < 0.8)] = 3
            pm = near & (lot >= 0.9)
            sp[pm] = 2
            h[pm] = np.clip(h[pm], 0, 60)
            r[pm] = 66
            old = ish & (D_ >= 34) & (h > 66) & (lot < 0.5)
            sp[old] = 3
            big = sp == 3
            r[big] = np.clip(r[big] * 1.3, 150, 240)
            h[big] = np.clip(h[big], 66, 100)
            stat['oaks'] += int(big.sum())
        # the Victory Drive medians are all palms
        f = shapely.contains_xy(MEDU, P_[:, 0], P_[:, 1])
        keep = ~f
        stat['median'] += int(f.sum())
        jk = (abs(P_[:, 0] - (2571 + 12 * (P_[:, 1] + 4968) / 156)) < 4) & (P_[:, 1] > -4972) & (P_[:, 1] < -4806)
        keep &= ~jk
        t, h, r, c, sp = t[keep], h[keep], r[keep], c[keep], sp[keep]
    for u, v, hh, rr, s_1 in XT:
        if ua <= u < ua + TS and vb - TS < v <= vb:
            t = np.vstack([t, [[round((u - ua) * 60), round((vb - v) * 60)]]]).astype('<u2')
            h = np.append(h, round(hh * 6)).astype('u1')
            r = np.append(r, round(rr * 30)).astype('u1')
            c = np.append(c, int(np.median(c)) if len(c) else 100).astype('u1')
            sp = np.append(sp, s_1).astype('u1')
            stat['palms'] += 1
    e = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    d['t'], d['th'], d['tr'], d['tc'], d['ts'] = e(t.astype('<u2')), e(h), e(r), e(c), e(sp)
    # walls
    for W_ in WALLS:
        q = [p for p in W_ if ua <= p[0] < ua + TS and vb - TS < p[1] <= vb + 0.01]
        if len(q) > 1:
            d.setdefault('sw', []).append([[round(float(a), 1), round(float(b), 1)] for a, b in q])
            stat['wall m'] += 8 * len(q)
    # boats
    if d.get('m'):
        wat = cv2.imdecode(np.frombuffer(base64.b64decode(d['m']), 'u1'), 1)[..., 1] > 120
        ok = (
            lambda u, v: 0 <= int((u - ua) / 4) < 256
            and 0 <= int((vb - v) / 4) < 256
            and wat[int((vb - v) / 4), int((u - ua) / 4)]
        )
        bo = []
        for q, fl in PIER:
            m = q.mean(0)
            mar = 6375 < m[0] < 6570 and -8740 < m[1] < -8560
            for a, b in zip(q, q[1:]):
                L = np.hypot(*(b - a))
                if L < 7:
                    continue
                tt = (b - a) / L
                nn = np.array([-tt[1], tt[0]])
                th = math.atan2(tt[1], tt[0])
                if not mar and (not fl or rngd.random() > 0.4):
                    continue
                if not mar and fl:
                    ss = [(L / 2, rngd.choice([-1, 1]))]
                else:
                    ss = [(s_, e_) for e_ in (-1, 1) for s_ in np.arange(4, L - 2, 13.5)]
                for s_, e_ in ss:
                    kd = int(rngd.choice([0, 1, 2, 3], p=[0.15, 0.42, 0.18, 0.25] if mar else [0.62, 0.25, 0.02, 0.11]))
                    Lw = [(6.2, 2.2), (11.5, 3.7), (19, 5.2), (10.2, 3.1)][kd]
                    if Lw[0] > L + 5:
                        kd = 0
                        Lw = (6.2, 2.2)
                    c_0 = a + tt * s_ + nn * e_ * (1.5 + Lw[1] / 2)
                    if (
                        rngd.random() < (0.12 if mar else 0)
                        or not ok(*c_0)
                        or any(math.hypot(c_0[0] - x[0], c_0[1] - x[1]) < (Lw[0] + x[5]) * 0.42 for x in bo)
                    ):
                        continue
                    if ua <= c_0[0] < ua + TS and vb - TS < c_0[1] <= vb:
                        bo.append(
                            [
                                round(float(c_0[0]), 1),
                                round(float(c_0[1]), 1),
                                round(th + (math.pi if rngd.random() < 0.5 else 0), 2),
                                kd,
                                round(float(rngd.random()), 2),
                                Lw[0],
                            ]
                        )
        if bo:
            d['bo'] = [x[:5] for x in bo]
            stat['boats'] += len(bo)
            stat['marina'] += sum(6300 < x[0] < 6600 and -8780 < x[1] < -8500 for x in bo)
