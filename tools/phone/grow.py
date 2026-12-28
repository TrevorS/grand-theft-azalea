"""Grows the downtown trees once and saves them for phones, and makes the half-size pictures.

usage: python3 tools/phone/grow.py        (needs playwright, Pillow and Chrome)

Run it again after changing data/trees.json, src/bake.js, or the tree code in src/world.js.
Writes m/trees.bin, m/img, m/cast and m/data.
"""

import base64, functools, glob, gzip, http.server, os, threading
from PIL import Image
from playwright.sync_api import sync_playwright

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
THREE = os.environ.get('THREE')  # a local copy of three 0.180, when there is no network


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


PACK = """() => {
  const S = [], at = { n: 0 };
  const T = [[Int16Array, 'h'], [Uint16Array, 'H'], [Int8Array, 'b'], [Uint8Array, 'B']];
  const put = (a) => { const t = T.find((q) => a instanceof q[0])[1], o = at.n; S.push([o, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)]); at.n = Math.ceil((o + a.byteLength) / 4) * 4; return [t, o, a.length]; };
  const F = [], put32 = (a) => { const o = at.n; S.push([o, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)]); at.n = o + a.byteLength; return ['f', o, a.length]; };
  const place = (P) => { const o = [0, 0, 0], n = P.length / 3; for (let i = 0; i < 3; i++) { let a = 1e9, b = -1e9; for (let k = i; k < P.length; k += 3) { a = Math.min(a, P[k]); b = Math.max(b, P[k]); } o[i] = Math.round((a + b) / 2); if (b - a > 160) throw Error('chunk too wide ' + (b - a)); } return [o, put(Int16Array.from(P, (v, i) => Math.round((v - o[i % 3]) * 400)))]; };
  const H = { trees: V.T.trees };
  H.leaves = BAKE.leaves.map((q) => { const [o, P] = place(q.P); return { o, P, N: put(q.N), S: put(Uint8Array.from(q.S, (v, i) => i % 4 ? Math.max(0, Math.min(255, Math.round(v * 100))) : v)), I: put(Uint16Array.from(q.I)) }; });
  H.wood = BAKE.wood.map((q) => { const [o, P] = place(q.P); return { k: q.k, th: q.th, o, P, N: put(q.N), K: put(q.K), I: put(q.I) }; });
  H.moss = BAKE.moss.map(([k, a]) => [k, put32(a)]);
  H.sprite = BAKE.sprite.map((a) => put(a));
  const h = new TextEncoder().encode(JSON.stringify(H)), b0 = Math.ceil((4 + h.length) / 4) * 4, out = new Uint8Array(b0 + at.n);
  new Uint32Array(out.buffer, 0, 1)[0] = h.length; out.set(h, 4); for (const [o, a] of S) out.set(a, b0 + o);
  window.OUT = out; return [out.length, H.leaves.length, H.wood.length, H.moss.length, BAKE.sprite[0].length];
}"""


def trees():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.environ.get('CHROME'),
            args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        )
        g = b.new_page(viewport={'width': 500, 'height': 400})
        g.set_default_timeout(400000)
        g.on('pageerror', lambda e: print('error', str(e)[:400]))
        if THREE:

            def local(r):
                u = r.request.url.split('three@0.180.0')
                if len(u) < 2:
                    return r.abort()
                head = {'access-control-allow-origin': '*', 'content-type': 'text/javascript'}
                r.fulfill(status=200, body=open(THREE + u[1]).read(), headers=head)

            g.route('https://**', local)
        g.add_init_script('globalThis.BAKE = { leaves: [] }')
        g.goto(f'http://127.0.0.1:{srv.server_port}/index.html?still&lite&grow')
        g.wait_for_function('window.V')
        print(g.evaluate(PACK))
        n = g.evaluate('OUT.length')
        raw = b''
        for i in range(0, n, 3000000):
            raw += base64.b64decode(
                g.evaluate(
                    '(i) => { let s = ""; const a = OUT.subarray(i, i + 3000000); for (let k = 0; k < a.length; k += 32768) s += String.fromCharCode(...a.subarray(k, k + 32768)); return btoa(s); }',
                    i,
                )
            )
        b.close()
    os.makedirs(ROOT + '/m', exist_ok=True)
    open(ROOT + '/m/trees.bin', 'wb').write(gzip.compress(raw, 9, mtime=0))
    print('trees.bin', len(raw) // 1000, 'KB,', os.path.getsize(ROOT + '/m/trees.bin') // 1000, 'KB packed')


def pictures():
    for f in [
        'img/aerial.jpg',
        'img/ground.png',
        'img/zone.png',
        'img/outer.jpg',
        'data/so/far.jpg',
        'data/so/map.jpg',
        'data/county.jpg',
        *(os.path.relpath(x, ROOT) for x in sorted(glob.glob(ROOT + '/cast/*.webp'))),
    ]:
        a, o = Image.open(os.path.join(ROOT, f)), os.path.join(ROOT, 'm', f)
        os.makedirs(os.path.dirname(o), exist_ok=True)
        s = a.resize((a.width // 2, a.height // 2), Image.NEAREST if f.endswith('.png') else Image.LANCZOS)
        s.save(o, **({'optimize': True} if f.endswith('.png') else {'quality': 85}))


if __name__ == '__main__':
    pictures()
    trees()
