"""Rebuild numeric IDs from public Ctrip city directory pages saved as HTML."""
from pathlib import Path
from collections import defaultdict
import json, re, sys
items=defaultdict(set)
for file in sys.argv[1:]:
    text=Path(file).read_text(encoding='utf-8')
    for slug,num,city in re.findall(r'href="/(?:hotel|international)/([a-zA-Z-]+)([0-9]+)/?"[^>]*>([^<]+)<',text):
        if slug.startswith('country'):continue
        name=city.removesuffix('酒店').split('(')[0]
        if name:items[name].add(int(num))
data={name:next(iter(ids)) for name,ids in items.items() if len(ids)==1}
if len(data)<1500:sys.exit('Incomplete city list')
out=Path(__file__).resolve().parents[1]/'src'/'hotelCities.js'
out.write_text('export default '+json.dumps(data,sort_keys=True,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(data))
