import {providers} from '../src/core.js'
import {town} from '../src/geography.js'
import {city,iata} from '../src/places.js'
import cities from '../src/hotelCities.js'
import {price} from './extract.mjs'

const label=s=>city(s)?.name||town(s,iata(s))?.zh||s.replace(/市$/,'')
export function packageSources(t){
 const id=cities[label(t.from)]
 const to=label(t.to)
 const result=providers({...t,keyword:to+'一日游'})[3].filter(x=>x.name==='去哪儿网')
 result.push(...providers(t)[3].filter(x=>['Headout','Klook 客路','GetYourGuide','Viator','Trip.com','美团'].includes(x.name)))
 if(Number.isInteger(id))result.unshift({kind:5,name:'携程旅行',url:'https://vacations.ctrip.com/list/whole/sc'+id+'.html?sv='+encodeURIComponent(to)})
 return result
}
export function tourRows(t,cards){
 const to=label(t.to),from=label(t.from)
 return cards.flatMap(({id,title,place,tag,subtitle,raw,deal})=>{
  const amount=price(raw)
  if(!amount||amount.currency!=='CNY'||!/^\d+$/.test(id)||!title.includes(to)||!/(跟团|小团|私家团|自由行|机酒|半自助|日游)/.test(title+tag))return []
  if(![from+'出发',to+'出发'].includes(place))return []
  const link='https://vacations.ctrip.com/tour/detail/p'+id+'s'+cities[from]
  const discount=deal.match(/已减\s*[¥￥]\s*[\d,]+(?:\.\d+)?/)?.[0]||''
  return [{title,tag,place,discount,...amount,subtitle:subtitle.slice(0,105),url:link}]
 }).sort((a,b)=>Number(b.place===from+'出发')-Number(a.place===from+'出发')||Number(!!b.discount)-Number(!!a.discount)||a.price-b.price)
}
export async function ctripTours(page,t){
 await page.locator('.list_product_box .list_sr_price').first().waitFor({timeout:4900}).catch(()=>{})
 const cards=await page.locator('.list_product_box').evaluateAll(list=>list.filter(e=>e.getClientRects().length).map(e=>{
  const get=k=>e.querySelector('.list_'+k)?.innerText.trim()||''
  return {id:e.dataset.trackProductId,title:get('product_title'),place:get('product_place'),tag:get('product_name'),subtitle:get('product_subtitle'),raw:get('sr_price'),deal:get('pricetag_row')}
 }))
 const rows=tourRows(t,cards)
 return {rows,status:rows.length?'已返回':'暂无匹配线路'}
}
export function packages(p,result){
 if(p.kind===5)return result
 const rows=result.rows.filter(q=>q.price>0&&q.currency&&!/单门票|仅门票|单人门票/.test(q.title)&&/套餐|联票|套票|通票|一日游|半日游|跟团游|自由行|日游|组合票|\b(combo|bundle|pass|day trip|day tour|guided walking tour|guided day trip)\b/i.test(q.title))
   .map(q=>({...q,tag:/联票|套票|通票|combo|pass/i.test(q.title)?'组合票':'当地游',place:'当地出发'}))
   .sort((a,b)=>Number(!!b.discount)-Number(!!a.discount)||(a.currency===b.currency?a.price-b.price:0))
 return {rows,status:rows.length?'已返回':result.rows.length?'暂无套餐':result.status,at:result.at}
}
