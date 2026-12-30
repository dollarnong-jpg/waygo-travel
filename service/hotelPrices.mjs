import {travelers} from '../src/search.js'
import {matchesDate} from './flightCheck.mjs'

// The hotel's own price panel may show several retailers. Never infer a retailer
// from a search-list rate or an advertisement for a different property.
export function sellerPrices(hotel,links){
 const offers=new Map()
 for(const {text,ad} of links){
  const lines=text.split('\n').map(x=>x.trim()).filter(Boolean)
  const [seller]=lines
  const money=lines.filter(x=>/^[¥￥][\d,]+$/.test(x))
  if(!seller||seller.length>65||money.length!==1||!lines.some(x=>/^(获取价格|访问网站)$/.test(x)))continue
  if(/房间|家庭间|双人间|套房|位房客|客房|价格|^¥|^￥|^赞助商|^访问/.test(seller))continue
  if(!lines.includes('官方网站')&&!/^[a-z0-9.-]+\.[a-z]{2,}$|^(?:Agoda|Expedia|Hostelworld|Trip|携程旅行|携程|美团|飞猪|去哪儿网|爱彼迎|Traveloka|Tripadvisor|Klook|Priceline|Vio|Airbnb|Kayak|Trivago|ZenHotels|HotelsCombined|Hopper|Tripbtoz|途牛|同程旅行|艺龙)$/i.test(seller))continue
  const price=Number(money[0].slice(1).replaceAll(',',''))
  if(!price||price>1e7)continue
  const name=lines.includes('官方网站')?'酒店官网':seller
  const prev=offers.get(name)
  if(prev&&(!prev.ad||ad))continue
  const detail=lines.flatMap(l=>l.split('·')).map(l=>l.trim()).find(l=>/^\d+ 位(?:成人|房客)/.test(l))?.slice(0,60)||''
  offers.set(name,{...hotel,price,seller:name,ad,detail,via:'Google 酒店',note:[name,'经 Google 酒店查询',ad?'推广展示':'',detail,'核对房型、儿童入住及税费'].filter(Boolean).join(' · ')})
 }
 return [...offers.values()]
}
async function sellers(ctx,hotel,t){
 const p=await ctx.newPage()
 try{
  const u=new URL(hotel.url)
  if(u.origin!=='https://www.google.com'||!u.pathname.startsWith('/travel/'))return []
  await p.goto(u.href,{waitUntil:'domcontentloaded',timeout:9800})
  const links=p.locator('a[href*="/travel/lodging/clk"]:visible,a[href*="/aclk?"]:visible')
  await p.getByText('所有选项',{exact:true}).first().waitFor({timeout:5200}).catch(()=>{})
  const dates=await p.locator('input:visible').evaluateAll(es=>es.map(e=>e.value))
  if(!matchesDate(dates[0]||'',t.start)||!matchesDate(dates[1]||'',t.end))return []
  const body=await p.locator('body').innerText({timeout:2000})
  const panel=body.split('返回到展示所有结果的列表')
  if(panel.length!==2||!panel[0].trim().endsWith(hotel.title)||!panel[1].includes('每晚总价格'))return []
  if(!panel[1].includes('退房\n'+travelers(t)+'\n'))return []
  const data=await links.evaluateAll(es=>es.filter(e=>e.innerText.length<450).map(e=>({text:e.innerText,ad:e.href.includes('/aclk?')})))
  return sellerPrices(hotel,data)
 }catch{return []}finally{await p.close().catch(()=>{})}
}
export async function compareHotels(page,t,quotes){
 if(t.rooms!==1)return quotes
 const byPrice=quotes.filter(r=>r.url).sort((a,b)=>a.price-b.price)
 const targets=[...new Set([...byPrice.filter(v=>!/Hostel|旅舍|青旅|宿舍/i.test(v.title)).slice(0,4),...byPrice])].slice(0,6)
 const completed=new Map()
 const stop=Date.now()+20500
 async function worker(){
  while(targets.length&&Date.now()<stop){
   const hotel=targets.shift()
   const list=await sellers(page.context(),hotel,t).catch(()=>[])
   if(list.length)completed.set(hotel,list)
  }
 }
 let timer
 try{
  await Promise.race([Promise.all([worker(),worker(),worker()]),new Promise(done=>{timer=setTimeout(done,24500)})])
 }finally{clearTimeout(timer)}
 return quotes.flatMap(q=>completed.get(q)||[q])
}
