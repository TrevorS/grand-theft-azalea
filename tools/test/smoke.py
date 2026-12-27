"""Loads the game in headless Chrome, steps it by hand and checks nothing broke.

usage: python3 tools/test/smoke.py        (needs playwright and Chrome; no graphics card needed, but slow without one)
"""

import base64, functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
TEST = """async () => {
  const { P, C, SO, city, cam, D, rec } = V, out = {};
  V.pr(1); let t = 5000;
  const step = s => { for (let i = 0; i < s * 60; i++) V.advance(1 / 60, t += 16.7); };
  const ok = () => isFinite(P.x + P.y + P.z);
  step(1); out.downtown = ok();
  let bad = 0; for (const b of D.b) { rec.card({ b }); if (/undefined|NaN/.test(document.getElementById('card').innerText)) bad++; } rec.close(); out.badCards = bad;
  await SO.arrive(4300, 8350, city, cam, P); P.x = 4300; P.z = 8350; C.snap = 1; step(1); out.sandfly = ok() && SO.T.size > 0; out.tiles = SO.T.size;
  V.draw(); out.triangles = V.renderer.info.render.triangles; return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=FLAGS)
    g = b.new_page(viewport={'width': 640, 'height': 360})
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(f'http://127.0.0.1:{srv.server_port}/index.html?still')
    g.wait_for_function('window.V', timeout=300000)
    r = g.evaluate(TEST)
    b.close()
print(r, errors)
sys.exit(0 if r['downtown'] and r['sandfly'] and not r['badCards'] and not errors else 1)
