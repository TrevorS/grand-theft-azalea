# places people ask for by name that the map data leaves out: [name, u, v, 0]
import json

p = '../repo/data/so/places.json'
o = [x for x in json.load(open(p)) if len(x) < 4 or x[3] != 5]
A = [
    ['Jalapeños', 4640, -8583],
    ['Isle of Hope Marina', 6394, -8700],
    ['Bluff Drive overlook', 6462, -8830],
    ['Oglethorpe Mall', 220, -7760],
    ['Truman Parkway', 2737, -5700],
    ['Talmadge Bridge', -1000, 1200],
    ['River Street', 45, 1200],
    ['City Market', -377, 966],
    ['Bay Street', -36, 1110],
]
n = {a[0] for a in A}
o = [x for x in o if x[0] not in n] + [a + [5] for a in A]
json.dump(o, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(o))
