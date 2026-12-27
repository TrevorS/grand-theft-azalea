"""Mean tree height per 32 m cell, for the leafy far view."""

from frame import *
import base64, json, cv2

h = np.load('chm.npy', mmap_mode='r')[::4, ::4].clip(0, 40).astype('f4')
c = cv2.resize(h[::-1], (NX * TS // 32, NY * TS // 32), interpolation=cv2.INTER_AREA)
net = json.load(open(OUT + '/net.json'))
net['can'] = base64.b64encode((c * 8).clip(0, 255).astype('u1').tobytes()).decode()
json.dump(net, open(OUT + '/net.json', 'w'), separators=(',', ':'))
