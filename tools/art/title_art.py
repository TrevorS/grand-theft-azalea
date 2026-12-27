# Title art: the simulator's own frames, inked and painted, plus hand-drawn azaleas, oak limb and moss.
import cv2, numpy as np, cairocffi as C, math, random, sys


def grade(im, shadow, mid, light, amt):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    x = np.arange(256) / 255.0
    ramp = np.zeros((256, 3))
    for c in range(3):
        ramp[:, 2 - c] = np.interp(x, [0, 0.45, 1], [shadow[c], mid[c], light[c]])
    return cv2.addWeighted(im, 1 - amt, cv2.LUT(cv2.merge([g] * 3), ramp.astype('u1').reshape(256, 1, 3)), amt, 0)


def ink(im, s=1.5, k=1.6, tau=0.985, eps=-0.6, phi=0.55):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype('f4')
    d = cv2.GaussianBlur(g, (0, 0), s) - tau * cv2.GaussianBlur(g, (0, 0), s * k)
    return np.where(d >= eps, 1, 1 + np.tanh(phi * (d - eps))).clip(0, 1).astype('f4')


def poster(path, out, shadow, mid, light, amt=0.3, sat=1.3, levels=7, flip=False, crop=None, gain=1.08):
    im = cv2.imread(path)
    im = cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_AREA)
    if crop:
        x0, y0, x1, y1 = crop
        im = cv2.resize(im[y0:y1, x0:x1], (1920, 1080), interpolation=cv2.INTER_CUBIC)
    if flip:
        im = im[:, ::-1].copy()
    src = im.copy()
    s = cv2.resize(im, (960, 540), interpolation=cv2.INTER_AREA)
    s = cv2.pyrMeanShiftFiltering(s, 7, 17, maxLevel=1)
    for _ in range(3):
        s = cv2.bilateralFilter(s, 7, 26, 7)
    im = cv2.resize(s, (1920, 1080), interpolation=cv2.INTER_CUBIC)
    for _ in range(2):
        im = cv2.bilateralFilter(im, 7, 22, 5)
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)
    x = np.arange(256) / 255.0
    q = x * levels
    f = np.floor(q)
    r = q - f
    lut = ((f + 1 / (1 + np.exp(-(r - 0.5) * 11))) / levels * 255 * gain).clip(0, 255).astype('u1')
    lab[..., 0] = cv2.LUT(lab[..., 0], lut)
    im = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
    h = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    h[..., 1] = cv2.LUT(h[..., 1], (np.arange(256) * sat).clip(0, 235).astype('u1'))
    im = cv2.cvtColor(h, cv2.COLOR_HSV2BGR)
    im = grade(im, shadow, mid, light, amt)
    e = cv2.bilateralFilter(src, 9, 40, 7)
    L = ink(e, 1.3) * (0.45 + 0.55 * ink(e, 3.0, eps=-1.1, phi=0.3))
    L = cv2.GaussianBlur(L, (0, 0), 0.6)[..., None]
    dark = np.array([52, 16, 38], 'f4')
    im = im.astype('f4') * L + dark * (1 - L)
    cv2.imwrite(out, im.clip(0, 255).astype('u1'), [1, 90])
    return im


# ---------------------------------------------------------------- drawn pieces
def surf(w, h):
    s = C.ImageSurface(C.FORMAT_ARGB32, w, h)
    return s, C.Context(s)


def rgb(c, h, a=1):
    c.set_source_rgba(int(h[1:3], 16) / 255, int(h[3:5], 16) / 255, int(h[5:7], 16) / 255, a)


INK = '#2a0f26'


def flower(c, x, y, r, a, pal, R, tilt=1.0):
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(1, tilt)
    for k in (0, 2, 4, 1, 3):
        c.save()
        c.rotate(k * math.tau / 5 + R.uniform(-0.06, 0.06))
        w = r * R.uniform(0.5, 0.58)
        l = r * R.uniform(0.95, 1.08)

        def petal():
            c.new_path()
            c.move_to(0, 0)
            c.curve_to(-w * 0.55, -l * 0.25, -w * 1.25, -l * 0.72, -w * 0.52, -l * 0.98)
            c.curve_to(-w * 0.25, -l * 1.08, -w * 0.12, -l * 1.0, 0, -l * 0.96)
            c.curve_to(w * 0.12, -l * 1.0, w * 0.25, -l * 1.08, w * 0.52, -l * 0.98)
            c.curve_to(w * 1.25, -l * 0.72, w * 0.55, -l * 0.25, 0, 0)

        petal()
        rgb(c, pal[1])
        c.fill_preserve()
        rgb(c, INK)
        c.set_line_width(r * 0.045)
        c.stroke()
        c.save()
        petal()
        c.clip()
        c.new_path()
        c.move_to(-w * 1.4, -l * 1.2)
        c.curve_to(-w * 0.3, -l * 0.95, -w * 0.2, -l * 0.5, 0, 0)
        c.line_to(-w * 1.6, 0)
        rgb(c, pal[0])
        c.fill()
        c.new_path()
        c.move_to(w * 0.25, -l * 1.0)
        c.curve_to(w * 0.75, -l * 0.8, w * 0.6, -l * 0.55, w * 0.3, -l * 0.42)
        c.curve_to(w * 0.5, -l * 0.62, w * 0.45, -l * 0.85, w * 0.25, -l)
        rgb(c, pal[2])
        c.fill()
        c.set_line_width(r * 0.018)
        rgb(c, pal[3], 0.7)
        for q in (-0.22, 0, 0.22):
            c.move_to(0, -l * 0.12)
            c.curve_to(q * w * 0.4, -l * 0.4, q * w * 1.4, -l * 0.6, q * w * 1.9, -l * 0.8)
            c.stroke()
        if k in (0,):
            rgb(c, pal[3])
            for _ in range(12):
                c.arc(R.uniform(-0.32, 0.32) * w, -l * R.uniform(0.2, 0.6), r * R.uniform(0.012, 0.026), 0, 7)
                c.fill()
        c.restore()
        c.restore()
    rgb(c, pal[3])
    c.arc(0, 0, r * 0.1, 0, 7)
    c.fill()
    for k in range(6):
        t = -1.57 + (k - 2.5) * 0.17
        L = r * R.uniform(0.62, 0.85)
        X, Y = math.cos(t) * L, math.sin(t) * L
        c.move_to(0, 0)
        c.curve_to(X * 0.3, Y * 0.5, X * 0.8, Y * 0.8, X, Y)
        rgb(c, '#fff1f6')
        c.set_line_width(r * 0.028)
        c.stroke()
        c.arc(X, Y, r * 0.04, 0, 7)
        rgb(c, '#5b2333')
        c.fill()
    c.restore()


def leaf(c, x, y, l, a, R):
    c.save()
    c.translate(x, y)
    c.rotate(a)
    w = l * 0.24

    def p():
        c.new_path()
        c.move_to(0, 0)
        c.curve_to(l * 0.3, -w * 1.2, l * 0.75, -w, l, 0)
        c.curve_to(l * 0.75, w, l * 0.3, w * 1.2, 0, 0)

    p()
    rgb(c, R.choice(['#1f6a4c', '#19573f', '#2d8259']))
    c.fill_preserve()
    rgb(c, INK)
    c.set_line_width(l * 0.026)
    c.stroke()
    c.save()
    p()
    c.clip()
    c.new_path()
    c.move_to(0, 0)
    c.line_to(l, 0)
    c.line_to(l, -l)
    c.line_to(0, -l)
    rgb(c, '#54b57e', 0.55)
    c.fill()
    c.restore()
    c.move_to(l * 0.05, 0)
    c.line_to(l * 0.92, 0)
    rgb(c, INK, 0.6)
    c.set_line_width(l * 0.018)
    c.stroke()
    c.restore()


PINK = ['#c01a72', '#ec3f97', '#ff9ccb', '#7d0b45']
WHITE = ['#e7b6cf', '#fff0f5', '#ffffff', '#c2377f']
CORAL = ['#d2354f', '#ff6b6b', '#ffb09c', '#80112e']


def bush(w, h, seed, shape, n=70, out=None, size=(58, 104)):
    R = random.Random(seed)
    s, c = surf(w, h)
    P = []
    for _ in range(n * 30):
        x, y = R.uniform(-40, w + 40), R.uniform(0, h + 30)
        t = shape(x / w) * h
        if y < t + 20 or any(math.hypot(x - a, y - b) < R.uniform(52, 70) for a, b in P):
            continue
        P.append((x, y))
        if len(P) >= n:
            break
    P.sort(key=lambda p: p[1])
    for x, y in P:
        for _ in range(4):
            leaf(c, x, y, R.uniform(85, 150), R.uniform(-3.0, -0.1) if R.random() < 0.75 else R.uniform(0, 6.28), R)
    for x, y in P:
        flower(
            c,
            x,
            y,
            R.uniform(*size) * (0.75 + 0.35 * y / h),
            R.uniform(0, 6.28),
            R.choice([PINK] * 6 + [WHITE] + [CORAL]),
            R,
            R.uniform(0.72, 1),
        )
    a = (
        np.ndarray((h, w, 4), 'u1', s.get_data(), strides=(s.get_stride(),)).copy()
        if False
        else np.frombuffer(bytes(s.get_data()), 'u1').reshape(h, s.get_stride() // 4, 4)[:, :w].copy()
    )
    al = a[..., 3:4].astype('f4') / 255
    a[..., :3] = np.where(al > 0, (a[..., :3] / np.maximum(al, 1e-3)).clip(0, 255), 0).astype('u1')
    cv2.imwrite(out, a, [cv2.IMWRITE_WEBP_QUALITY, 88])
    return a


def limb(w, h, seed, out):
    R = random.Random(seed)
    s, c = surf(w, h)
    c.set_line_cap(1)
    c.set_line_join(1)

    def branch(pts, w0, w1):
        N = 60
        L = []
        for i in range(N + 1):
            t = i / N
            a, b, d, e = pts
            q = 1 - t
            x = q**3 * a[0] + 3 * q * q * t * b[0] + 3 * q * t * t * d[0] + t**3 * e[0]
            y = q**3 * a[1] + 3 * q * q * t * b[1] + 3 * q * t * t * d[1] + t**3 * e[1]
            L.append((x, y, w0 + (w1 - w0) * t))
        for col, k, dy in ((INK, 1.0, 0), ('#3d1c33', 0.82, 0), ('#6a3047', 0.35, -0.22)):
            rgb(c, col)
            for i in range(N):
                x, y, q = L[i]
                X, Y, _ = L[i + 1]
                c.set_line_width(q * k)
                c.move_to(x, y + q * dy)
                c.line_to(X, Y + q * dy)
                c.stroke()
        return L

    B = branch(((-60, 40), (w * 0.25, 110), (w * 0.42, 20), (w * 0.78, 92)), 118, 16)
    B2 = branch(((w * 0.2, 70), (w * 0.3, 170), (w * 0.42, 150), (w * 0.52, 205)), 44, 7)
    B3 = branch(((w * 0.45, 60), (w * 0.55, -10), (w * 0.66, 10), (w * 0.9, -20)), 36, 10)
    for X, k in ((B, 150), (B2, 60), (B3, 40)):
        for _ in range(k):
            x, y, q = R.choice(X[3:])
            l = R.uniform(0.25, 1) ** 1.5 * h * 0.62
            sw = R.uniform(-14, 14)
            for m in range(R.randint(3, 7)):
                L = l * R.uniform(0.5, 1)
                dx = R.uniform(-11, 11)
                rgb(c, R.choice(['#5c5f58', '#84866f', '#a09c7e', '#454a48', '#c4b692']), R.uniform(0.75, 1))
                c.set_line_width(R.uniform(1.2, 3.6))
                c.move_to(x + dx * 0.4, y + q * 0.3)
                c.curve_to(x + dx, y + L * 0.35, x + dx * 1.4 + sw, y + L * 0.65, x + sw * 1.5 + dx * 0.4, y + L)
                c.stroke()
                for _ in range(5):
                    t = R.random()
                    X0 = x + dx * (0.6 + t * 0.5) + sw * t
                    Y0 = y + L * t
                    c.set_line_width(1.1)
                    c.move_to(X0, Y0)
                    c.rel_curve_to(R.uniform(-9, 9), 5, R.uniform(-9, 9), 12, R.uniform(-5, 5), 20)
                    c.stroke()
    a = np.frombuffer(bytes(s.get_data()), 'u1').reshape(h, s.get_stride() // 4, 4)[:, :w].copy()
    al = a[..., 3:4].astype('f4') / 255
    a[..., :3] = np.where(al > 0, (a[..., :3] / np.maximum(al, 1e-3)).clip(0, 255), 0).astype('u1')
    cv2.imwrite(out, a, [cv2.IMWRITE_WEBP_QUALITY, 86])
    return a


def over(b, a, x, y, s=1.0):
    a = cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    H, W = b.shape[:2]
    h, w = a.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    q = a[y0 - y : y1 - y, x0 - x : x1 - x]
    al = q[..., 3:4] / 255.0
    b[y0:y1, x0:x1] = b[y0:y1, x0:x1] * (1 - al) + q[..., :3] * al


if __name__ == '__main__':
    M = 'frames/'
    O = '../../title/'  # frames/ holds three 1920x1080 screenshots from the game
    poster(M + 'a2.jpg', O + 's1.jpg', (40, 14, 60), (214, 74, 124), (255, 214, 158), amt=0.24, crop=(480, 90, 1920, 900))
    poster(M + 'a4.jpg', O + 's2.jpg', (34, 18, 66), (226, 92, 110), (255, 220, 150), amt=0.26)
    poster(M + 'a1.jpg', O + 's3.jpg', (30, 22, 62), (200, 90, 150), (255, 226, 190), amt=0.2)
    bush(1000, 520, 4, lambda x: 0.12 + 0.95 * max(0, x) ** 1.5, 60, O + 'azalea_l.webp')
    bush(900, 430, 9, lambda x: 0.15 + 0.95 * max(0, 1 - x) ** 1.7, 50, O + 'azalea_r.webp')
    limb(1500, 520, 3, O + 'limb.webp')
