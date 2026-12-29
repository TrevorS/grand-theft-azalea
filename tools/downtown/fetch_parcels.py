# county parcel digest, 2025: when built, what it is used for, and the building's own address. Owners are never asked for.
import requests,json
U='https://pub.sagis.org/arcgis/rest/services/OpenData/Parcels/MapServer/27/query'
F='PIN,PropAddress_Num,PropAddress_PreDir,PropAddress_StreetName,PropAddress_StreetType,YearBuilt,Effective_YB,Property_Use,Land_Use_1'
o=0;R=[]
while 1:
    d=requests.get(U,params=dict(f='geojson',where='1=1',geometry='-81.108,32.0555,-81.0780,32.088',geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects',outFields=F,outSR=4326,resultOffset=o,resultRecordCount=1000,orderByFields='OBJECTID'),timeout=120).json()
    f=d.get('features',[]);R+=f;o+=len(f)
    if len(f)<1000: break
json.dump(R,open('parcels.json','w'));print(len(R),R[0]['properties']);y=[r['properties']['YearBuilt'] for r in R];print('with year',sum(bool(x) and int(float(x))>1700 for x in y))
