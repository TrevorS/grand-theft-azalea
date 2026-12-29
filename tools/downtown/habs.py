import json,re
R=json.load(open('dlg.json'));O=[]
SKIP={'ga0013','ga0137','ga0160','ga0162','ga0113','ga0445','ga0053','ga0151','ga0156'}
AL={'ga0459':(2,'East Bay Street','City Hall'),'ga0026':(1,'East Bay Street','U.S. Custom House'),'ga0046':(207,'Bull Street','Independent Presbyterian Church'),'ga0221':(121,'Barnard Street','Telfair Academy'),
'ga0075':(225,'West President Street','Trinity Church'),'ga0459':(2,'East Bay Street','City Hall'),'ga0132':None,'ga0130':None,'ga0091':(124,'Abercorn Street','Owens-Thomas House'),'ga0010':(10,'East Oglethorpe Avenue','Juliette Gordon Low Birthplace'),
'ga0030':(41,'Martin Luther King Jr. Boulevard','William Scarborough House'),'ga0032':(28,'Bull Street','Christ Church'),'ga0017':(329,'Abercorn Street','Andrew Low House'),'ga0020':(119,'East Charlton Street','Battersby-Hartridge House'),
'ga0015':(19,'East Bay Street',''),'ga0128':(507,'East Saint Julian Street','Hampton Lillibridge House'),'ga0135':(404,'East Bryan Street','Eppinger-Lane House'),'ga0067':None,'ga0045':None,'ga0048':None,'ga0051':None,'ga0047':(204,'East Hull Street','Minis House'),'ga0056':(110,'East Oglethorpe Avenue','Lachlan McIntosh House'),'ga0066':(127,'West Oglethorpe Avenue','Waring House'),'ga0005':(230,'Barnard Street','Champion-McAlpin-Fowlkes House'),'ga0019':(220,'East Oglethorpe Avenue','Dr. Charlton House'),'ga0141':(100,'East Bay Street','Savannah Cotton Exchange'),'ga0028':(107,'East Oglethorpe Avenue','William Clark House'),'ga0055':(112,'West Hull Street','Le Page House')}
for k,x in sorted(R.items()):
    i=k[-6:];t=x['title']
    if 'Savannah, Chatham' not in t or i in SKIP: continue
    d=' ; '.join(x['dcterms_description'] or []);y=re.search(r'dates:\s+(.*?) Initial',d);y=y[1].strip() if y else ''
    if i in AL:
        if not AL[i]: continue
        n,s,nm=AL[i];ns=[n]
    else:
        q=re.sub(r'Savannah (Victorian )?Historic District, ','',t).split(', Savannah, Chatham')[0]
        q=re.sub(r' ?\((House|Houses|House, Doorway|Portico|Doorway)\)','',q)
        m=re.search(r'(\d+(?:[-,& ]+\d+)*) ((?:East|West) )?([A-Z][A-Za-z. ]+?)(?: (Street|Avenue|Lane))?$',q)
        if not m: print('?',i,q);continue
        ns=[int(z) for z in re.findall(r'\d+',m[1])];s=(m[2] or '')+m[3]+' '+(m[4] or 'Street');s=s.replace('Ogelthorpe','Oglethorpe').replace('Oglethorpe Street','Oglethorpe Avenue')
        if s.endswith('Street Street'): s=s[:-7]
        nm=q[:m.start()].strip(' ,')
    nm=re.sub(r'\s*\(.*?\)','',nm)
    a=(re.search(r'\d{4}',y) or [''])[0];yy=(('About ' if 'ca' in y else 'After ' if 'after' in y else '')+a) if a else ''
    if len(re.findall(r'\d{4}',y))>1: yy='–'.join(re.findall(r'\d{4}',y)[:2])
    O.append(dict(id=i,n=ns,s=s,name=nm,y=yy,by='William Jay, architect' if i in('ga0091','ga0221') else 'Hyman W. Witcover, architect' if i=='ga0459' else 'John Holden Greene, architect' if i=='ga0046' else 'James Hamilton Couper, architect' if i=='ga0032' else 'William Gibbons Preston, architect' if i=='ga0141' else ''))
json.dump(O,open('habs_dt.json','w'));print(len(O));print([(o['n'],o['s'],o['name'],o['y']) for o in O])
