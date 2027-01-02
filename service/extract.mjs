export function price(text){
 const m=/^(?:起价\s*|from\s*)?(HK\$|US\$|CNY|RMB|CN¥|USD|HKD|THB|SGD|MYR|IDR|INR|KRW|AUD|NZD|CAD|CHF|PHP|VND|TWD|EUR|GBP|JPY|¥|￥|€|£|฿|\$)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s*(?:起|起价|\/人|\/晚|每晚|每人))?$/i.exec(text.trim())
 if(!m)return null
 const currency=({'HK$':'HKD','US$':'USD','€':'EUR','£':'GBP','฿':'THB','CN¥':'CNY','￥':'CNY','¥':'CNY','$':'USD',RMB:'CNY'})[m[1].toUpperCase()]||m[1].toUpperCase()
 const value=Number(m[2].replaceAll(',','')+'.'+(m[3]||0))
 return value>0&&value<1e8?{price:value,currency}:null
}
// Some sites display a local currency even with curr=CNY. A bare dollar
// sign does not identify which dollar currency the provider is quoting.
export function listingPrice(text){
 const raw=text.trim().replace(/^(?:[$¥￥€£฿]\s*)?([\d,.]+)\s+([A-Z]{3})$/, '$2 $1')
 if(/^\$/.test(raw))return null
 return price(raw)
}
const lines=s=>s.split('\n').map(v=>v.trim()).filter(Boolean)
function distinct(rows){
 const keys=new Set()
 return rows.filter(r=>{if(!r.title||keys.has(r.title))return false;keys.add(r.title);return true}).slice(0,24)
}
export function hotels(body){
 const a=lines(body),rows=[]
 let start=a.findIndex(v=>/[\d,]+\s*个结果/.test(v))
 if(start<0)return []
 for(let i=start+2;i<a.length;i++){
  const p=listingPrice(a[i])
  if(!p||!a.slice(i+1,i+9).some(v=>/酒店|设施|客房/.test(v)))continue
  let name=a[i-1]
  const full=a.slice(i+1,i+9).find(v=>v.includes('的设施'))
  if(full)name=full.split('的设施')[0].replace(/（[^）]*星级酒店）$/,'')
  if(/特惠|优惠/.test(name))name=a[i-2]||''
  if(name.length<2||name.length>100||/价格|筛选|以下|住宿地点/.test(name))continue
  rows.push({...p,title:name,unit:'night',basis:'每晚参考价',note:'税费与房型以预订页为准'})
 }
 return distinct(rows)
}
export function activities(body){
 const a=lines(body),rows=[]
 for(let i=1;i<a.length;i++){
  const p=price(a[i])
  if(!p||/^Original price$/i.test(a[i-1])||price(a[i+1]||''))continue
  const name=a.slice(Math.max(0,i-12),i).reverse().find(v=>v.length>=10&&/[A-Za-z\u4e00-\u9fa5]/.test(v)&&!price(v)&&!/^\d|^Original price|^Free cancellation|^Flexible duration|^Extended validity|^Instant confirmation|^Mobile ticket|^Guided tour$|^Book now|^Meals included|^Transfers included|^Audio guide|^Entry to|^Hotel pickup/i.test(v))
  const old=/^Original price$/i.test(a[i-2])&&price(a[i-1]||'')
  const discount=old&&old.currency===p.currency&&old.price>p.price?'原价 '+old.price+' '+p.currency:''
  if(name)rows.push({...p,...(discount?{discount}:{}),title:name.slice(0,145),unit:'person',basis:'活动起价',note:'需核对日期、票种与儿童适用条件'})
 }
 return distinct(rows)
}
export function flightRows(body){
 const a=lines(body),rows=[]
 for(let i=1;i<a.length;i++){
  const p=listingPrice(a[i])
  if(!p)continue
  const prev=a.slice(Math.max(0,i-20),i)
  const times=prev.filter(v=>/\d{1,2}:\d\d/.test(v))
  if(times.length<2)continue
  const text=prev.slice(prev.lastIndexOf(times.at(-2))).filter(v=>!/排放|二氧化碳|CO2|^[-+]?\d+%|^\d+$|碳当量|平均水平/.test(v)).join(' ')
  if(!/直飞|经停|中转|小时|nonstop|stop|hr/i.test(text))continue
  rows.push({...p,title:text.slice(0,125),basis:'往返展示价',unit:'all',note:'请核对返程搭配、行李与人数'})
 }
 return distinct(rows)
}
