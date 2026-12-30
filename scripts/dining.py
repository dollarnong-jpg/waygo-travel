"""python3 scripts/dining.py michelin_my_maps.csv YYYY-MM-DD"""
import csv, datetime, json, sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlparse

date=datetime.date.fromisoformat(sys.argv[2]).isoformat()
root=Path(__file__).resolve().parents[1]/'src'/'dining'
root.mkdir(exist_ok=True)
tiers={'3 Stars':3,'2 Stars':2,'1 Star':1,'Bib Gourmand':0,'Selected Restaurants':-1}
groups=defaultdict(list)
seen=set()
with open(sys.argv[1],encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        url=urlparse(r['Url'])
        if url.scheme!='https' or url.netloc!='guide.michelin.com' or '/restaurant/' not in url.path:
            continue
        if url.path in seen: continue
        lat,lng=round(float(r['Latitude']),6),round(float(r['Longitude']),6)
        if not (-90<lat<90 and -180<=lng<=180): continue
        seen.add(url.path)
        # Keep factual fields, omit editorial reviews, photos, phone and commercial links.
        groups[r['Location']].append([r['Name'],tiers[r['Award']],r['Cuisine'],len(r['Price'].strip()),lat,lng,r['Address'],url.path,int(r['GreenStar']=='1')])
if len(seen)<15000: sys.exit('Incomplete input')
tiles=defaultdict(dict)
locations=[]
for place,restaurants in sorted(groups.items()):
    lat,lng=[sorted(r[i] for r in restaurants)[len(restaurants)//2] for i in (4,5)]
    key=str(int((lat+90)//20)*20+int((lng+180)//20))
    tiles[key][place]=restaurants
    locations.append([place,round(lat,3),round(lng,3),key])
def save(target,data):
    target.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
for key,items in tiles.items(): save(root/(key+'.json'),items)
save(root.parent/'dining-index.json',{'date':date,'locations':locations,'count':len(seen)})
print(date,len(seen),len(locations),len(tiles))
