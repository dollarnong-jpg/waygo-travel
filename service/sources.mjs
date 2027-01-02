import {metric,highlights,original} from '../src/media.js'
import {ctripTours} from './packages.mjs'
import {referenceFares} from './airPrice.mjs'
import {directHotels} from './directHotels.mjs'
import {compareHotels} from './hotelPrices.mjs'
import {routeGuide} from './routes.mjs'
import {googleWithFallback,readFlight,separateFares} from './flightCheck.mjs'
import {inventory} from "./inventory.mjs"
import {discover} from './discover.mjs'
import {ages,travelers} from '../src/search.js'
import {iata} from '../src/places.js'
import {activities,hotels,price,listingPrice} from './extract.mjs'

const fail=status=>({status,rows:[]})
const result=rows=>rows.length?{status:'已返回',rows}:fail('未找到匹配项')
const text=page=>page.locator('body').innerText({timeout:4000})
const inputs=page=>page.locator('input:visible').evaluateAll(els=>els.map(e=>({value:e.value,label:e.ariaLabel||''})))
function matchingDates(values,t){
 return [t.start,t.end].every(date=>{
  const [,month,day]=date.split('-').map(Number)
  return values.some(({value})=>value.includes(date)||value.startsWith(month+'月'+day+'日'))
 })
}
export function blocked(url,body,status){
 if(/captcha|verify\.|\/sorry\/|challenge|verification/i.test(url.split(/[?#]/)[0])||/异常流量|安全验证|完成验证|人机验证|验证您是|浏览器验证|please complete the verification|unusual traffic|verify you are human|whaleguard|checking your browser|访问验证|安全检查/i.test(body.slice(0,800)))return '需要平台验证'
 if(status===401||/\/login|\/signin|passport\./i.test(url.split(/[?#]/)[0]))return '需要登录'
 if(status===403||status===429||status===432)return '平台限制访问'
 if(status>=400)return '页面不可用'
}
async function googleHotels(page,t,emit){
 if(!matchingDates(await inputs(page),t))return fail('日期未匹配')
 const count=page.locator('button[aria-label^="旅客人数"],[role=button][aria-label^="旅客人数"]').first()
 await count.filter({hasText:new RegExp('^'+travelers(t)+'$')}).waitFor({timeout:4200}).catch(()=>{})
 if((await count.innerText()).trim()!==String(travelers(t)))return fail('入住人数未匹配')
 if(ages(t).length){
  await count.click()
  const options=page.locator('[aria-label*="个儿童的年龄"]:visible [role=option][aria-selected=true]:visible')
  await options.nth(ages(t).length-1).waitFor({timeout:3200}).catch(()=>{})
  await page.waitForTimeout(650)
  const actual=(await options.allTextContents()).map(v=>v.trim())
  await page.keyboard.press('Escape')
  if(actual.length!==ages(t).length||actual.some((label,i)=>ages(t)[i]<2?!/0\s*-\s*1/.test(label):Number(label)!==ages(t)[i]))return fail('儿童年龄未匹配')
 }
 const quotes=await page.locator('a[aria-label][href*="/travel/hotels/entity/"],a[aria-label][href*="/travel/search?"]').evaluateAll(links=>links.flatMap(el=>{
  const match=el.ariaLabel?.match(/^(.+?) - 价格 (.+?) 起/)
  if(!match||!el.getClientRects().length)return []
  const detail=Array.from(document.querySelectorAll('a[data-suffix="/prices"]')).find(a=>a.ariaLabel==='查看'+match[1]+'的价格')
  const url=new URL(detail?.href||el.href)
  for(const k of ['ved','ei','authuser','sa'])url.searchParams.delete(k)
  return [{title:match[1],raw:match[2],basis:'每晚参考价',unit:'night',note:'核对房型与税费',url:url.href}]
 }))
 const parsed=quotes.map(({raw,...q})=>({...q,...listingPrice(raw)})).filter(q=>q.price>0)
 const rows=parsed.length?parsed.filter((q,i)=>parsed.findIndex(r=>r.title===q.title)===i):hotels(await text(page))
 if(t.rooms>1)for(const row of rows)row.note='单间展示价，需核对分房与总价'
 const clean=list=>list.filter(q=>q.currency!=='CNY'||q.price>=10)
 emit?.(clean(rows))
 return result(clean(await compareHotels(page,t,rows,values=>emit?.(clean(values)))))
}
async function guide(page,p,t){
 const selectors={
  '抖音':'a[href*="/video/"],a[href*="/note/"]',
  'Google Maps':'a[href*="/maps/place/"]','小红书':'a[href*="/explore/"],a[href*="/search_result/"]',
  'Instagram':'a[href*="/reel/"],a[href*="/p/"]','Google 搜索':'a:has(h3)',
  '马蜂窝':'a[href*="/i/"]','大众点评':'a[href*="/shop/"]'
 }
 if(['抖音','Instagram','小红书'].includes(p.name)){
  const list=await page.locator(selectors[p.name]).evaluateAll(els=>els.filter(a=>a.getClientRects().length).slice(0,36).map(a=>{
   const el=a.closest('section.note-item,li,article,[data-e2e="search-card"]')||a
   const img=a.querySelector('img')
   const text=el.innerText||a.ariaLabel||''
   const label=(el.querySelector('.title,[data-e2e="video-desc"]')?.innerText||img?.alt||a.ariaLabel||text.split('\n').find(v=>v.trim().length>6&&!/^[\d:.\s万]+$/.test(v))||'').trim()
   const likes=el.querySelector('.like-wrapper .count,[data-e2e="video-like-count"]')?.innerText||text.match(/([\d.,]+[万亿KkMm]?)\s*(?:次点赞|个赞|likes\b)/i)?.[1]
   const views=text.match(/([\d.,]+[万亿KkMm]?)\s*(?:次播放|次观看|views\b)/i)?.[1]
   return {title:label.slice(0,130),url:a.href,likes,views,description:label.slice(0,300),video:/\/(video|reel)\//.test(a.href)||!!el.querySelector('video,.play-icon')}
  }))
  return result(list.filter((q,i)=>q.title&&original(q.url)&&list.findIndex(r=>r.url===q.url&&r.title)===i).map(q=>({title:q.title,url:q.url,likes:metric(q.likes),views:metric(q.views),summary:highlights(q),video:q.video})))
 }
 const list=await page.locator(selectors[p.name]).evaluateAll(els=>els.filter(a=>a.getClientRects().length&&!a.closest('[role=article]')?.innerText?.includes('赞助商')).slice(0,18).map(a=>({
  title:(a.innerText||a.ariaLabel||a.querySelector('img')?.alt||'').trim().split('\n')[0].slice(0,90),
  url:a.href
 })))
 return result(list.filter((a,i)=>a.title.length>1&&a.url.startsWith('https:')&&list.findIndex(b=>b.title===a.title)===i).slice(0,8))
}
// Only accept item-level prices in visible result cards. Skip crossed-out list prices.
async function cards(page,p,t,body){
 const selectors={
  '去哪儿网':p.kind===1?'.b-airfly,.flight-item,.flight-list-item':'.hotel-item,.hotel-list-item,.b_hotel_book',
  'Booking.com':'[data-testid="property-card"]','Agoda':'[data-selenium="hotel-item"]',
  'Hotels.com':'[data-stid="lodging-card-responsive"]','爱彼迎':'[data-testid="card-container"]',
  'Google Flights':'li','携程旅行':p.kind===1?'.flight-item':'.hotel-card,.list-card',
  'Skyscanner':'[class*="FlightsTicket"]','KAYAK':'.nrc6','.':'article',
  'Trip.com':'.flight-item,.hotel-card,.product-card,.gl-search-result-item',
  '美团':'.list-item,.hotel-item','GetYourGuide':'[data-test-id*="activity-card"]',
  'Klook 客路':'.activity-card,[class*="activity-card"]','Viator':'[data-automation="product-card"]'
 }
 if(p.kind===1&&p.name!=='去哪儿网'&&(!iata(t.from)||!iata(t.to)||!body.includes(iata(t.from))||!body.includes(iata(t.to))))return fail('未匹配航线')
 const cards=await page.locator(selectors[p.name]||'article').evaluateAll(els=>els.filter(el=>el.getClientRects().length).slice(0,18).map(el=>{
  const clone=el.cloneNode(true)
  clone.querySelectorAll('del,s,[style*="line-through"],[aria-hidden=true]').forEach(e=>e.remove())
  const title=el.querySelector('h2,h3,h4,[data-testid=title],[data-selenium=hotel-name],[itemprop=name]')?.innerText||el.innerText.split('\n')[0]
  return {title,values:[...clone.querySelectorAll('[class*="price" i],[data-testid*="price" i],[data-selenium*="price" i],strong')].map(a=>a.textContent.trim()).filter(s=>s.length<35)}
 }))
 const rows=[]
 for(const card of cards){
  const value=card.values.map(price).find(Boolean)
  if(!value||!card.title?.trim())continue
  rows.push({...value,title:card.title.trim().slice(0,120),unit:'all',basis:'平台展示价',note:'需核对日期、人数及计价方式'})
 }
 return result(rows)
}
export async function lookup(page,p,t,emit){
 if(p.name==='12Go')return referenceFares(page,t,emit)
 if(p.name==='FlightConnections')return routeGuide(page,t)
 if(p.name==='Google Flights'&&process.env.WAYGO_SERPAPI_KEY){
  const quotes=await inventory(t).catch(()=>[])
  if(quotes.length)return result(quotes)
 }
 if(['Google Maps','维基导游'].includes(p.name))return discover(page,t,p)
 const resp=await page.goto(p.url,{waitUntil:'domcontentloaded',timeout:p.kind===1?13000:18000}).catch(async err=>{
  if(p.kind!==1||err.name!=='TimeoutError')throw err
  if(page.url().startsWith('https:')&&await page.locator('body').isVisible())return null
  return page.goto(p.url,{waitUntil:'commit',timeout:7000})
 })
 if(resp?.status()>=400)return fail(blocked(page.url(),await text(page).catch(()=>''),resp.status()))
 // Read populated pages as soon as cards or an explicit challenge are visible.
 await page.waitForFunction(kind=>{
  const text=document.body?.innerText||''
  if(/安全验证|人机验证|异常流量|verify you are human|访问验证/i.test(text.slice(0,800)))return true
  if(kind===2)return document.querySelectorAll('a[aria-label*=" - 价格 "],[data-testid=property-card],[data-selenium=hotel-item],.hotel-card,.hotel-item').length>=2
  if(kind===1)return /[¥￥]\s*\d/.test(text)&&/\d{1,2}:\d{2}/.test(text)
  if(kind===5)return !!document.querySelector('.list_product_box .list_sr_price')
  if(kind===3)return /[¥￥$]\s*\d/.test(text)
  return document.querySelectorAll('a[href*="/video/"],a[href*="/explore/"],a[href*="/note/"],a[href*="/p/"]').length>=4
 },p.kind,{timeout:p.kind===1?4000:p.kind===4?4200:2900}).catch(()=>{})

 const body=await text(page)
 const problem=blocked(page.url(),body,resp?.status())
 if(problem)return fail(problem)
 if(p.kind===5)return ctripTours(page,t)
 if(p.kind===1){
  if(p.name==='Google Flights'){
   const answer=await googleWithFallback(page,t)
   if(answer.rows.length||!/票价|机场选项|未能加载机场/.test(answer.status)||blocked(page.url(),await text(page),200))return answer
   const legs=await separateFares(page,t)
   return legs.length?result(legs):answer
  }
  if(p.name==='去哪儿网'){
   const fields=await inputs(page)
   if(fields.slice(0,4).every(v=>!v.value))return fail('网页版未返回，请在去哪儿客户端查价')
  }
  return readFlight(page,p,t)
 }
 if(p.kind===2&&p.name!=='Google 酒店'){
  if(p.name==='去哪儿网'&&(new URL(page.url()).hostname==='www.qunar.com'||/页面不存在/.test(body)))return fail('原站跳转首页，未提供房价')
  return directHotels(page,p,t,true,blocked)
 }
 if(p.name==='去哪儿网'){
  if(new URL(page.url()).hostname==='www.qunar.com'||/页面不存在|页面可能不存在/.test(body))return fail('平台未开放结果页')
  if(p.kind>=3){
   await page.locator('.mp-sight-info a,.mp-sight-ticket-item a').first().waitFor({timeout:8000}).catch(()=>{})
   const entries=await page.locator('.mp-sight-info a[href*="detail_"],.mp-sight-ticket-item a[href]').evaluateAll(links=>links.flatMap(a=>{
    if(!a.getClientRects().length)return []
    const card=a.closest('.mp-sight-ticket-item')
    const visible=(card||a).innerText.trim()
    const line=visible.split('\n').map(x=>x.trim()).find(x=>x&&/[a-zA-Z\u4e00-\u9fa5]/.test(x)&&!/^([\d.]+评论|随买随用|今日可用|明日可用|可订今日|可订明日|¥|￥)/.test(x))
    const amount=visible.match(/[¥￥]\s*[\d,.]+/)
    if(!line||!amount)return []
    const url=new URL(a.href)
    for(const k of [...url.searchParams.keys()])if(!['productId','spuId','id','sightId'].includes(k))url.searchParams.delete(k)
    return [{title:line.slice(0,100),amount:amount[0],url:url.href,activity:!!card}]
   }))
   const rows=[]
   for(const q of entries){
    const value=price(q.amount)
    if(!value||rows.some(v=>v.title===q.title&&v.price===value.price))continue
    rows.push({title:q.title,...value,url:q.url,basis:q.activity?'活动起价':'相关产品起价',unit:'person',note:'平台列表价，可能是周边体验，请核对使用日期、票种和儿童条件'})
   }
   return result(p.kind===4?rows.filter(v=>v.basis==='活动起价').map(({title,url})=>({title,url})):rows)
  }
  const values=await inputs(page)
  const visible=[body,...values.map(v=>v.value)].join(' ')
  if(!visible.includes(t.to)||p.kind===1&&!visible.includes(t.from))return fail('目的地未匹配')
  if(!matchingDates(values,t))return fail('日期未匹配')
 }
 if(p.kind===2)return readHotel(page,p,t,emit)
 if(p.name==='Headout'){
  await page.waitForFunction(()=>/Original price|Free cancellation|Mobile ticket|Extended validity/.test(document.body.innerText),null,{timeout:7500}).catch(()=>{})
  return result(activities(await text(page)))
 }
 if(p.kind===4&&/登录后查看|登录后即可/.test(body))return fail('需要登录')
 if(p.kind===4)return guide(page,p,t)
 return cards(page,p,t,body)
}

export async function readHotel(page,p,t,emit){
 if(p.name==='Google 酒店')return googleHotels(page,t,emit)
 return directHotels(page,p,t,false,blocked)
}
