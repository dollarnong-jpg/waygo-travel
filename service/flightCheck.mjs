import {identifyLeg} from '../src/airPrice.js'
import {airports,pairs} from '../src/airports.js'
import {iata} from '../src/places.js'
import {ages,travelers,flights} from '../src/search.js'
import {flightRows,price} from './extract.mjs'

// A failed city-level search may still have valid individual airports.
export async function googleWithFallback(page,t){
 const start=Date.now()
 const first=await googleSearch(page,t).catch(()=>fail('未能加载机场选择器'))
 if(first.rows.length||Date.now()-start>13500||/sorry|captcha/i.test(page.url()))return first
 const [a,b]=pairs(t)[1]||[]
 if(!a||!b||!/机场|票价/.test(first.status))return first
 const alternate=flights(t,a,b)
 try{
  const r=await page.goto(alternate,{waitUntil:'domcontentloaded',timeout:7500})
  if(!r?.ok()||/sorry|captcha/i.test(page.url()))return fail('请在原站核对航班')
  const result=await googleSearch(page,{...t,from:a,to:b})
  if(result.rows.length)return {...result,rows:result.rows.map(q=>({...q,url:alternate}))}
  return fail(first.status+' · '+b+' 暂无匹配价')
 }catch{return first}
}
const compact=str=>str.replace(/\s+/g,' ').trim()
export function matchesAirport(place,value){
 const codes=[iata(place),...airports(place)].filter(Boolean)
 return codes.some(c=>new RegExp('(?:^|[^A-Z])'+c+'(?![A-Z])','i').test(value))||
   (!/^[a-z]{3}$/i.test(place)&&value.includes(place.replace(/市$/,'')))
}
export function matchesDate(text,iso){
 const [year,m,d]=iso.split('-').map(Number)
 const dates=[...text.matchAll(/(?:(20\d\d)[年./-])?(\d{1,2})[月./-](\d{1,2})(?:日|号|\b)/g)]
 return dates.some(([,y,mo,day])=>(!y||+y===year)&&+mo===m&&+day===d)
}
const fail=status=>({rows:[],status})
export function googleResult(t,values,body,way='往返'){
 if(!values[0]?.value&&!values[1]?.value)return fail('平台未带入出发地和目的地')
 const fields=values.map(v=>v.value+' '+v.label)
 if(!matchesAirport(t.from,fields[0]||'')||!matchesAirport(t.to,fields[1]||''))return fail('平台显示的机场与行程不符')
 if(!matchesDate(fields[2]||'',t.start)||(way==='往返'&&!matchesDate(fields[3]||'',t.end)))return fail('请核对平台往返日期')
 if(/出了点问题|未返回结果|没有找到航班/.test(body))return fail('平台未返回该航线票价')
 if(!compact(body).includes(way+' '+travelers(t)+' '))return fail('平台乘客人数未匹配')
 const rows=flightRows(body).filter(q=>{
  const match=q.title.match(/\b([A-Z]{3})\s*[–—-]\s*([A-Z]{3})\b/)
  return !match||(matchesAirport(t.from,match[1])&&matchesAirport(t.to,match[2]))
 })
 if(compact(body).includes('价格包含所需税费和 '+travelers(t)+' 名乘客的费用')){
  for(const row of rows){
   row.basis=travelers(t)+' 人'+way+'含税价'
   row.note='按全员计价，行李和可选服务可能另收费'
  }
 }
 for(const row of rows)Object.assign(row,identifyLeg(row.title,t.start))
 return rows.length?{rows,status:'已返回'}:fail('未读到完整票价')
}
export async function googleSearch(page,t,interactive=false,way="往返"){
 const inputs=()=>page.locator('input:visible').evaluateAll(es=>es.filter(e=>e.type!=='password').slice(0,4).map(e=>({label:e.ariaLabel||'',value:e.value})))
 if(!interactive){
  await page.waitForFunction(()=>document.querySelectorAll('input').length>=3,null,{timeout:4000}).catch(()=>{})
  for(const [i,place] of [t.from,t.to].entries()){
   const v=(await inputs())[i]
   if(v&&matchesAirport(place,v.label+' '+v.value))continue
   const field=page.locator('input:visible').nth(i)
   if(!await field.count())return fail('平台搜索框加载失败')
   const code=airports(place)[0]
   if(!code)return fail('请填写机场三字码')
   await field.click({timeout:3000})
   await page.waitForTimeout(600)
   await page.keyboard.press('ControlOrMeta+a')
   await page.keyboard.type(code,{delay:120})
   const option=page.getByRole('option',{name:new RegExp('(?:^|[^A-Z])'+code+'(?![A-Z])')}).first()
   if(!await option.waitFor({timeout:8100}).then(()=>true,()=>false))return fail('平台未加载 '+code+' 机场选项')
   await option.click()
   await page.waitForTimeout(600)
  }
  // Some locales leave the date overlay open after airport selection.
  const finish=page.getByRole('button',{name:/^(完成|Done)(?:$|[，, ])/}).last()
  if(await finish.isVisible())await finish.click({timeout:2500}).catch(()=>{})
  const submit=page.getByRole('button',{name:/搜索航班|^搜索$|Search for flights|^Search$/}).last()
  if(await submit.isVisible())await submit.click()
  const wait=()=>page.waitForFunction(()=>/[¥￥]\s*\d|出了点问题|未返回结果|没有找到航班/.test(document.body.innerText),null,{timeout:11000}).catch(()=>{})
  await wait()
  if(await submit.isVisible()&&!/[¥￥]\s*\d|出了点问题|未返回结果|没有找到航班/.test(await page.locator('body').innerText())){
   await submit.click({timeout:2500}).catch(()=>{})
   await wait()
  }
  const retry=page.getByText('重新加载',{exact:true}).first()
  if(await retry.isVisible()){
   await retry.click({timeout:1800})
   await page.waitForTimeout(1200)
   await wait()
  }
  await page.waitForTimeout(850)
 }
 return googleResult(t,await inputs(),await page.locator('body').innerText(),way)
}
const selectors={
 '去哪儿网':'.b-airfly,.flight-item,.flight-list-item',
 '携程旅行':'.flight-item,.flight-box,.flight-list-item,.flight-card',
 'Trip.com':'.flight-item,.flight-card,[data-testid="flight_card"]',
 'Skyscanner':'[class*="FlightsTicket"],[data-testid*="itinerary"]',
 'KAYAK':'.nrc6,[data-resultid]'
}
export function evaluateCards(t,header,cards){
 if(!header.trim())return fail('平台搜索条件为空')
 const where=[t.from,t.to].map(place=>matchesAirport(place,header))
 if(!where[0]&&!where[1])return fail('平台未带入出发地和目的地')
 const firstCode=airports(t.from).map(c=>header.indexOf(c)).filter(x=>x>=0)
 const lastCode=airports(t.to).map(c=>header.indexOf(c)).filter(x=>x>=0)
 if(firstCode.length&&lastCode.length&&Math.min(...firstCode)>Math.min(...lastCode))return fail('平台航线方向不符')
 if(!where.every(Boolean))return fail('请核对原站的出发或到达机场')
 if(![t.start,t.end].every(date=>matchesDate(header,date)))return fail('平台未确认往返日期')
 if(!/往返|round.?trip|return/i.test(header))return fail('未确认往返行程')
 const count=header.match(/(\d+)\s*(?:位|名|个)?\s*(成人|乘客|旅客|人|adults?|travel(?:l)?ers?|passengers?)/i)
 const kids=header.match(/(\d+)\s*(?:位|名|个)?\s*(?:儿童|children|child)/i)
 const adultCount=count&&/成人|adult/i.test(count[2])
 if(!count||+count[1]!== (adultCount?t.people:travelers(t))||
   (ages(t).length&&(!kids||+kids[1]!==ages(t).length||ages(t).some(age=>age<2||age>=12))))return fail('需核对成人和儿童人数')
 const rows=[]
 for(const card of cards){
  if((card.title.match(/\b\d{1,2}:\d{2}\b/g)||[]).length<2)continue
  const amount=card.values.map(price).find(Boolean)
  if(!amount||rows.some(q=>q.title===card.title))continue
  rows.push({...amount,...identifyLeg(card.title,t.start),title:card.title,unit:'all',basis:'往返展示价',note:'请在平台确认每人或全员总价、返程、税费及行李'})
 }
 return rows.length?{status:'已返回',rows}:fail('未读到含航班时刻的报价')
}
export async function readFlight(page,p,t){
 if(p.name==='Google Flights')return googleSearch(page,t,true)
 const header=await page.evaluate(()=>{
  const inputs=[...document.querySelectorAll('input:not([type=password])')].filter(e=>e.getClientRects().length&&['text','search','date'].includes(e.type)).slice(0,8)
  return inputs.map(e=>e.value).join(' ')+' '+document.body.innerText.slice(0,650)
 })
 const cards=await page.locator(selectors[p.name]).evaluateAll(es=>es.filter(e=>e.getClientRects().length&&!e.querySelector('input[type=password]')).slice(0,20).map(el=>{
  const values=[...el.querySelectorAll('[class*="price" i],[data-testid*="price" i],strong')].filter(e=>e.getClientRects().length&&!e.closest('del,s,[aria-hidden=true]')&&!getComputedStyle(e).textDecorationLine.includes('line-through')).map(e=>e.innerText.trim())
  return {values,title:el.innerText.replace(/\s+/g,' ').trim().slice(0,165)}
 }))
 return evaluateCards(t,header,cards)
}

export async function separateFares(page,t){
 const [a,b]=pairs(t)[0]||[]
 if(!a||!b)return []
 // An unavailable outbound page must not consume the return leg's time budget.
 const legs=await Promise.all([false,true].map(async back=>{
  const results=[]
  const trip=back?{...t,from:t.to,to:t.from,start:t.end}:t
  const url=flights(trip,back?b:a,back?a:b,true)
  const part=await page.context().newPage()
  const timer=setTimeout(()=>part.close().catch(()=>{}),26000)
  try{
   part.setDefaultTimeout(3600)
   const response=await part.goto(url,{waitUntil:'domcontentloaded',timeout:10000})
   if(!response?.ok()||/sorry|captcha/i.test(part.url()))return []
   await part.waitForTimeout(1800)
   const leg=await googleSearch(part,trip,false,'单程')
   if(/sorry|captcha/i.test(part.url()))return []
   for(const row of leg.rows){
    const direction=back?'返程':'去程'
    results.push({...row,partyBasis:row.basis,url,date:trip.start,direction,legLabel:direction,basis:direction+'单程价',note:'仅含'+direction+'，需另购另一程。请核对全员、行李及退改条款'})
   }
  }catch{}finally{clearTimeout(timer);await part.close().catch(()=>{})}
  return results
 }))
 return legs.flat()
}
