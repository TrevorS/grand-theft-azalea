import requests,json,time
S=requests.Session();S.headers['User-Agent']='city-data-check/0.1';R={}
for pg in range(1,8):
    r=S.get('https://dlg.usg.edu/records.json',params={'q':'Savannah','f[collection_titles_sms][]':'Historic American Buildings Survey/Historic American Engineering Record/Historic American Landscapes Survey','per_page':100,'page':pg},timeout=60)
    if r.status_code!=200: print(pg,r.status_code);break
    d=r.json()['response']['docs']
    for x in d: R[x['id']]=x
    print(pg,len(d));time.sleep(1.5)
    if len(d)<100: break
json.dump(R,open('dlg.json','w'));print(len(R))
x=next(iter(R.values()),{});print(json.dumps(x)[:2500])
