"""Gives the saved data a new name in sw.js when any of it has changed. Run before every push.

usage: python3 tools/phone/stamp.py
"""

import hashlib, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
h = hashlib.sha256()
for d in ('cast', 'data', 'icons', 'img', 'in', 'm', 'planes', 'title'):
    for r, ds, fs in sorted(os.walk(os.path.join(ROOT, d))):
        for f in sorted(fs):
            p = os.path.join(r, f)
            h.update(os.path.relpath(p, ROOT).encode() + hashlib.sha256(open(p, 'rb').read()).digest())
p = os.path.join(ROOT, 'sw.js')
s = open(p).read()
n = re.sub(r"azalea-data-\w+", 'azalea-data-' + h.hexdigest()[:10], s)
open(p, 'w').write(n)
print('changed' if n != s else 'same', h.hexdigest()[:10])
