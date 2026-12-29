"""One downtown dataset for both copies: the public file with everything open sources and our own notes can add.
in: repo's block.json, the working copy (for our own notes on 57 buildings), county parcel digest without owners, open addresses
out: block.json (public) and extra.json (stays off GitHub: city layers and photos that need permission)"""
import sys,json,re,collections,pickle,base64,os
import numpy as np,shapely
from shapely.geometry import shape,Point,box
sys.path.insert(0, '.')
from mbase import UV
from pyproj import Transformer
from shapely.ops import transform
T=Transformer.from_crs(4326,32617,always_xy=True).transform
P=json.load(open('block0.json'));Q=json.load(open('block/data/block.json'));QB={b['id']:b for b in Q['b']}
AB={'ST':'Street','AVE':'Avenue','BLVD':'Boulevard','LN':'Lane','SQ':'Square','RD':'Road','DR':'Drive','CT':'Court','PL':'Place','TER':'Terrace','ROW':'Row','WAY':'Way','ALY':'Alley'}
DR={'E':'East ','W':'West ','N':'North ','S':'South '}
def addr(a):
    n=(a['PropAddress_Num'] or '').strip();s=(a['PropAddress_StreetName'] or '').strip()
    if not n.isdigit() or n=='0' or not s: return None
    w=s.title();w=re.sub(r"'S\b","'s",w);w=re.sub(r'\bMc([a-z])',lambda m:'Mc'+m[1].upper(),w);w=re.sub(r'(\d)(St|Nd|Rd|Th)\b',lambda m:m[1]+m[2].lower(),w)
    if w=='Mcdonough': w='McDonough'
    if w=='Martin Luther King Jr': w='Martin Luther King Jr.'
    return int(n),(DR.get((a['PropAddress_PreDir'] or '').strip(),'')+w+' '+AB.get((a['PropAddress_StreetType'] or '').strip().upper(),(a['PropAddress_StreetType'] or '').title())).strip()
L=[]
for r in json.load(open('parcels.json')):
    if not r['geometry']: continue
    g=UV(transform(T,shape(r['geometry'])))
    L.append((g.buffer(0),r['properties']))
ST=shapely.STRtree([g for g,_ in L]);USE={'R':'Homes','C':'Business','E':'Church, school, city or nonprofit','H':'Historic'}
c=collections.Counter()
for b in P['b']:
    un=shapely.union_all([box(*r[:4]) for r in b['r']]);k=[i for i in ST.query(un,predicate='intersects') if L[i][0].intersection(un).area>.3*min(un.area,L[i][0].area) and L[i][0].area<40000]
    A=collections.Counter(filter(None,(addr(L[i][1]) for i in k)));Y=[int(float(L[i][1]['YearBuilt'] or 0)) for i in k];Y=[y for y in Y if 1733<=y<=2026]
    U=[(L[i][1]['Property_Use'] or ' ')[0] for i in k]
    j=b['j'];j.pop('parcel',None)
    if Y: j['parcel']={'y':collections.Counter(Y).most_common(1)[0][0]};c['year']+=1
    if U and USE.get(U[0]): j.setdefault('parcel',{})['u']=USE[collections.Counter(U).most_common(1)[0][0]] if USE.get(collections.Counter(U).most_common(1)[0][0]) else USE[U[0]]
    f=b['f'];
    if A:
        s=collections.Counter();[s.update({x[1]:n}) for x,n in A.items()];st=s.most_common(1)[0][0];n=sorted({x[0] for x in A if x[1]==st})
        nm=(f'{n[0]}–{n[-1]} ' if 1<len(n)<5 and n[-1]-n[0]<12 else f'{n[0]} ')+st
        # county addresses join the ones open maps already had, written the same way
        have={re.sub(r'\bst\b\.?$','Street',x,flags=re.I) for x in j['addr']}
        j['addr']=sorted(have|{f'{x[0]} {x[1]}' for x in A})[:4]
        if b['name'].startswith('A building'): b['name']=nm;c['named']+=1
    b['name']=re.sub(r'\bst$','Street',b['name'])
    m=re.match(r'^([\d,;\- ]+\d) (?=[A-Z])',b['name'])
    if m and re.search(r'[,;-]',m[1]): z=sorted(map(int,re.findall(r'\d+',m[1])));b['name']=(f'{z[0]}–{z[-1]} ' if z[-1]>z[0] else f'{z[0]} ')+b['name'][m.end():]
    q=QB[b['id']]
    if q.get('card') and b['id']!='whit400':
        b['name']=q['name'];c['note']+=1
        for z in('cr','cy','by','note'):
            if q.get(z): b[z]=q[z]
        if b['id']=='temple': b['note']='A Gothic Revival synagogue.'
        if 'typed date' in b.get('note',''): b['note']='One of a semi-detached pair.'
        if 'when the card' in b.get('note',''): b['note']='An Italian Renaissance mansion with a curved garden loggia. It housed Armstrong College for many years.'
    if b['name'].startswith('A building'): c['generic']+=1
# names, dates and architects from the federal Historic American Buildings Survey, matched by address
FIX={'ga0046':'','ga0031':'1820','ga0459':'1904–05','ga0221':'1818–19','ga0026':'1848–52','ga0141':'1886–87','ga0404':'1852–53','ga0150':'1833','ga0132':'','ga0066':''}
norm=lambda x:re.sub(r'[^a-z0-9 ]','',x.lower().replace('–','-').replace('saint','st')).strip()
W=collections.defaultdict(list)
for b in P['b']:
    for x in b['j']['addr']: W[norm(x)].append(b)
miss=[]
for o in json.load(open('habs_dt.json')):
    hit=[]
    for n in o['n']:
        for b in W.get(norm(f"{n} {o['s']}"),[]):
            if b not in hit and b['name']!='Carriage house': hit.append(b)
    if not hit:
        miss.append((o['n'][0],o['s'],o['name']));continue
    hit.sort(key=lambda b:-(b['r'][0][2]-b['r'][0][0])*(b['r'][0][3]-b['r'][0][1]))
    y=FIX.get(o['id'],o['y']);many=len(o['n'])>1
    if many and o['id'] in('ga0161','ga0138'): hit=hit[:1]
    for b in hit if many else hit[:1]:
        if o['name'] and b['name'][0].isdigit():
            nn=next((n for n in o['n'] if norm(f"{n} {o['s']}") in [norm(x) for x in b['j']['addr']]),o['n'][0]);b['name']=f"{o['name']}, {nn} {o['s']}";c['habs name']+=1
        if y and not b.get('cr') and not b.get('cy'): b['cr']=y;c['habs year']+=1
        if o['by'] and not b.get('by'): b['by']=o['by']
        b['habs']=o['id']
print('not on this map or no match',miss)
for i,h in(('mercer','ga0130'),('temple','ga0132')):
    next(b for b in P['b'] if b['id']==i)['habs']=h
# buildings with no year on record take the middle of their nearest neighbours', for the Years slider only
yr=lambda b:int((re.findall(r'1[789]\d\d',str(b.get('cr') or b.get('cy') or '')) or [b['j'].get('parcel',{}).get('y') or 0])[0])
C=np.array([[(b['r'][0][0]+b['r'][0][2])/2,(b['r'][0][1]+b['r'][0][3])/2] for b in P['b']]);YY=np.array([yr(b) for b in P['b']]);kn=np.where((YY>0))[0];old=np.array([b['m'] for b in P['b']])
ev=[]
for i,b in enumerate(P['b']):
    o=kn[kn!=i];d=np.hypot(*(C[o]-C[i]).T)+(old[o]!=old[i])*40;e=int(np.median(YY[o[np.argsort(d)[:5]]]))
    if YY[i]==0: b['j']['ye']=e;c['guessed']+=1
    h=(QB[b['id']]['j'].get('hist') or {}).get('y')
    if h: ev.append((abs((YY[i] or e)-int(str(h)[:4])),YY[i]>0))
ev=np.array(ev);print('against city dates: on record median off',np.median(ev[ev[:,1]==1,0]),'guessed',np.median(ev[ev[:,1]==0,0]))
X=box(-352,-782,352,1270)
seen=set();par=[];pt={}
for g,a in L:
    if not g.intersects(X): continue
    for q in shapely.get_parts(g):
        if q.geom_type!='Polygon' or q.area>9000 or q.area<8: continue
        w=[[round(x,1),round(y,1)] for x,y in np.array(q.simplify(.15).exterior.coords)[:,:2]];k=str(w[0])+str(len(w))+str(round(q.area))
        if k not in seen: seen.add(k);par.append(w)
    r=addr(a)
    if r and r not in pt: z=g.representative_point();pt[r]=[round(z.x,1),round(z.y,1)]
P['parcels']=par;P['addr']=[p for p in pt.values() if abs(p[0])<350];P['histo']=[]
g=P['ghost'];G=Q['ghost'];g['name']=G['name'];g['note']='A wood-frame house with a full porch stood here in 1962. The 2019 laser finds no roof and the 2025 aerial photo shows parked cars.';g['cr']=G.get('cr');g['cy']=G.get('cy')
P['counts']={'parcels':len(par),'addr':len(P['addr']),'places':P['counts']['places'],'trees':P['counts']['trees']};P.pop('public',None)
if os.path.exists('pix.json'): P['pix']=json.load(open('pix.json'))
s=json.dumps(P,separators=(',',':'));assert not re.search(r'(?i)"(pin|owner|card|mail)',s);open('block.json','w').write(s)
print(dict(c),P['counts'],len(s)//1024,'KB');print([b['name'] for b in P['b']][::55]);print(G['note'])

# the private add-on
E={'y':{},'pix':{},'histo':Q['histo'],'addr':Q['addr']};im={}
for b in P['b']:
    q=QB[b['id']];h=(q['j'].get('hist') or {}).get('y')
    if h and not b.get('cr') and not b.get('cy'): E['y'][b['id']]=int(str(h)[:4])
    if q.get('card') and q.get('photo')!=0: E['pix'][b['id']]=[b['name']+' in the 1960s','In the 1960s'];im[b['id']]=q['card']
E['pix'][G['id']]=['20 East Gaston Street in 1962','1962'];im[G['id']]=133
B64={k:'data:image/jpeg;base64,'+base64.b64encode(open(f'block/img/c{v}.jpg','rb').read()).decode() for k,v in im.items() if os.path.exists(f'block/img/c{v}.jpg')}
E['pix']={k:v for k,v in E['pix'].items() if k in B64}
json.dump(E,open('extra.json','w'),separators=(',',':'));json.dump(B64,open('survey.json','w'));print('extra: years',len(E['y']),'photos',len(B64),round(os.path.getsize('survey.json')/1e6,1),'MB')
