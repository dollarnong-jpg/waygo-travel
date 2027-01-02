import {matchesDate} from './flightCheck.mjs'
import {city} from '../src/places.js'
import {town} from '../src/geography.js'
import {ages,travelers} from '../src/search.js'
import {days} from '../src/core.js'
import {price,listingPrice} from './extract.mjs'
export const selectors={
 '美团':'.hotel-item,.poi-item,.hotel-card,[class*=hotelItem],[class*=hotel-card],.list-item',
 '携程旅行':'[class*=hotelCard],[class*=hotel-card],[class*=hotelItem],.list-card,.hotel-card,[data-testid=hotel-card]',
 'Trip.com':'[class*=hotel-card],[class*=hotelCard],.hotel-item,.hotel-card,.product-card,[data-testid=hotel-card]',
 '去哪儿网':'.hotel-item,.hotel-list-item,.b_hotel_book,.hotel_info,.hotel-list .item,[class*=hotelItem]',
 'Booking.com':'[data-testid=property-card]','Agoda':'[data-selenium=hotel-item]',
 'Hotels.com':'[data-stid=lodging-card-responsive]','爱彼迎':'[data-testid=card-container]'
}
const failure=status=>({status,rows:[]})
const normalize=s=>s.normalize('NFKD').replace(/[\u0300-\u036f\s]/g,'').toLowerCase()
export function checkStay(t,header){
 const aliases=[t.to,t.to.replace(/市$/,''),city(t.to)?.en,town(t.to)?.en].filter(Boolean)
 if(!aliases.some(n=>normalize(header).includes(normalize(n))))return '原站目的地未匹配'
 const cleaned=header.replace(/(\d{1,2})月(\d{1,2})日\s*(?:至|到|[-–—])\s*(\d{1,2})日/g,'$1月$2日至$1月$3日').replace(/(\d+)\s*月\s*(\d+)\s*日/g,'$1月$2日')
 if(!matchesDate(cleaned,t.start)||!matchesDate(cleaned,t.end))return '需确认入住和退房日期'
 const adults=header.match(/(\d+)\s*(?:位|名|个)?\s*(?:成人|大人|adults?)/i)
 const kids=header.match(/(\d+)\s*(?:位|名|个)?\s*(?:儿童|孩子|小孩|children|child)/i)
 const rooms=header.match(/(\d+)\s*(?:间(?!\s*卧室)|rooms?)/i)
 const guests=header.match(/(\d+)\s*(?:位|名|个)?\s*(?:房客|人入住|住客|客人|guests?)/i)
 if(rooms&&+rooms[1]!==t.rooms||adults&&+adults[1]!==t.people||kids&&+kids[1]!==ages(t).length||guests&&+guests[1]!==travelers(t))return '原站房间或入住人数不符'
 return ''
}
export function hotelRows(t,cards){
 const rows=[]
 for(const card of cards){
  const title=card.title?.trim()
  if(!title||title.length>130||/^[¥￥$€£]|登录|选择日期|仅剩|查看价格|推荐排序/.test(title))continue
  // Match a unit to its own price first. A hotel card may show both rates,
  // in either order, alongside unrelated amounts such as taxes.
  const nightly=/每(?:间每?)?晚|[／/]\s*(?:间[夜晚]|晚)|per (?:room per )?night|nightly/i
  const full=/总价|总额|合计|\btotal\b|全程/i
  const options=card.values.flatMap(raw=>{
   const line=raw.trim()
   const amount=price(line.replace(/^(?:(?:含税)?总价|合计|全程|每(?:间每?)?晚|total)\s*[:：]?\s*/i,'').replace(/\s*(?:起|[／/]\s*(?:间[夜晚]|晚)|每(?:间每?)?晚|含税|总价|per night|total)$/i,'').trim())
   if(!amount||amount.currency==='CNY'&&amount.price<10)return []
   const stay=full.test(line),night=nightly.test(line)
   return [{amount,stay:stay&&!night,night:night&&!stay}]
  })
  if(!options.length||rows.some(q=>q.title===title))continue
  const best=options.find(v=>v.stay)||options.find(v=>v.night)||options[0]
  const {amount}=best
  const unknown=!best.night&&!best.stay
  const night=best.night||unknown&&nightly.test(card.basis)&&!full.test(card.basis)
  const stay=best.stay||unknown&&full.test(card.basis)&&!nightly.test(card.basis)
  rows.push({...amount,title,unit:night?'night':'all',basis:night?'每晚展示价':stay?(days(t)-1)+' 晚展示总价':'平台展示价 · 计价待核对',note:'请核对入住人数、儿童年龄、房型、税费及每晚或全程口径'})
 }
 return rows
}
async function submitCity(page,p,t){
 if(await page.locator('input[type=password]:visible').count())return
 const name=t.to.replace(/市$/,'')
 if(p.name==='美团'&&new URL(page.url()).hostname==='i.meituan.com'){
  const destination=page.getByText('目的地',{exact:true}).first()
  if(!await destination.isVisible())return
  if(!(await page.locator('body').innerText()).slice(0,75).includes(name)){
   await destination.click()
   const match=page.getByText(name,{exact:true}).first()
   if(!await match.waitFor({timeout:1800}).then(()=>true,()=>false))return
   await match.click()
   await page.waitForTimeout(450)
  }
  if((await page.locator('body').innerText()).slice(0,75).includes(name))
   await page.getByText('查找酒店',{exact:true}).first().click()
 }else{
  const field=page.locator('input[placeholder*="目的地"]:visible,input[placeholder*="城市"]:visible,input[data-selenium="textInput"]:visible,input[placeholder*="Destination"]:visible').first()
  if(!await field.isVisible())return
  const current=await field.inputValue()
  if(current.includes(name)&&await page.locator(selectors[p.name]).count())return
  await field.click()
  await field.fill(name)
  const option=page.locator('[role=option],.suggest-item,[class*=suggestItem],[class*=suggestion-item],[class*=auto-complete-item],.city-item,[data-selenium=autocomplete-list-item]').filter({hasText:name}).first()
  if(!await option.waitFor({timeout:3000}).then(()=>true,()=>false))return
  await option.click()
  const submit=page.getByRole('button',{name:/^(搜索|查找酒店|查询|搜 索|Search)$/i}).first()
  if(await submit.isVisible())await submit.click()
 }
 await page.locator(selectors[p.name]).first().waitFor({timeout:5600}).catch(()=>{})
}
// Match the amount explicitly tied to the requested night count. Ignore
// crossed-out prices, pay-later instalments and the separate per-night line.
export function rentalRows(t,cards){
 const nights=days(t)-1
 if(t.rooms!==1)return []
 const rows=[]
 for(const {title,path,text} of cards){
  if(!title||!/^\/rooms\/\d+$/.test(path))continue
  const line=text.split('\n').map(v=>v.match(/^\s*([^/]+?)\s*\/\s*(\d+)\s*(?:晚|nights?)(?:\s*[,，].*)?\s*$/i)).find(Boolean)
  if(!line||Number(line[2])!==nights)continue
  const amount=listingPrice(line[1])
  if(!amount||rows.some(r=>r.path===path))continue
  const url=new URL('https://www.airbnb.com'+path)
  url.search=new URLSearchParams({check_in:t.start,check_out:t.end,adults:t.people,children:ages(t).filter(n=>n>=2).length,infants:ages(t).filter(n=>n<2).length})
  rows.push({...amount,title,path,url:url.href,unit:'all',basis:nights+' 晚展示总价',note:'整段住宿总价，请核对房源、儿童政策和税费'})
 }
 return rows
}
export async function directHotels(page,p,t,auto,blocked){
 const selector=selectors[p.name]
 if(!selector)return failure('暂无该平台酒店列表')
 const inspect=async()=>{
  const header=await page.evaluate(()=>{
   const inputs=Array.from(document.querySelectorAll('input')).filter(e=>e.getClientRects().length&&['text','search','date'].includes(e.type)&&!/user|mobile|phone|login|pass|账号|密码|手机/i.test(e.name+' '+e.placeholder)).slice(0,9)
   return document.body.innerText.slice(0,450)+' '+inputs.map(e=>e.value).join(' ')
  })
  const search=p.name==='爱彼迎'?header.split('筛选条件')[0]:header
  return blocked(page.url(),header,200)||checkStay(t,search)
 }
 // Rental search criteria may load several seconds after the empty shell.
 if(p.name==='爱彼迎'&&auto){
  await page.locator(selector).locator('[data-testid="price-availability-row"]').first().waitFor({timeout:8200}).catch(()=>{})
 }
 let problem=await inspect()
 if(auto&&p.name!=='爱彼迎'&&!/登录|验证|限制/.test(problem)&&(problem||!await page.locator(selector).count())){
  await submitCity(page,p,t).catch(()=>{})
  problem=await inspect()
 }
 if(problem)return failure(problem)
 if(p.name==='爱彼迎'){
  if(t.rooms!==1)return failure('请在原站确认多间房源')
  const locator=page.locator(selector)
  const cards=await locator.evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length).slice(0,30).map(el=>({
   title:el.querySelector('[data-testid="listing-card-name"]')?.innerText?.trim(),
   path:el.querySelector('a[href*="/rooms/"]')?.pathname,
   text:el.querySelector('[data-testid="price-availability-row"]')?.innerText||''
  })))
  const rows=rentalRows(t,cards)
  return rows.length?{rows,status:'已返回'}:failure('未读到匹配晚数的总价')
 }
 const cards=await page.locator(selector).evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length).slice(0,30).map(el=>{
  const title=el.querySelector('h2,h3,h4,[data-testid=title],[data-selenium=hotel-name],[itemprop=name],[class*=hotelName],[class*=hotel-name],[class*=hotel_name],.poi-name,.name')?.innerText||el.innerText.split('\n')[0]
  const amounts=[...el.querySelectorAll('[class*="price" i],[data-testid*="price" i],[data-selenium*="price" i],strong')].filter(e=>{
   if(!e.getClientRects().length||e.closest('del,s,[aria-hidden=true]'))return false
   for(let n=e;n&&n!==el;n=n.parentNode)if(getComputedStyle(n).textDecorationLine.includes('line-through')||/old.price|origin.price|strike|discount|coupon/i.test(n.className))return false
   return !e.querySelector('del,s')
  })
  const values=amounts.map(e=>e.innerText.replace(/\s+/g,' ').trim()).filter(s=>s.length<35)
  return {title,values,basis:el.innerText.slice(-190)}
 }))
 const rows=hotelRows(t,cards)
 if(!rows.length&&await page.getByText(/登录(后|后才可|才能)?(查看房价|看价)|Sign in to see (room )?(rates|prices)/i).first().isVisible())return failure('需要登录核对房价')
 return rows.length?{status:'已返回',rows}:failure('未读到可核对的房价')
}
