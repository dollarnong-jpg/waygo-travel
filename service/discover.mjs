import {town} from '../src/geography.js'
import {city,iata} from '../src/places.js'
import {ages} from '../src/search.js'
import {dist,days} from '../src/core.js'

// Read visible geographic search results, excluding promoted listings.
async function onMap(page,t,topic){
 const query=encodeURIComponent(t.to+' '+topic)
 await page.goto('https://www.google.com/maps/search/'+query+'?hl=zh-CN',{waitUntil:'domcontentloaded',timeout:14000})
 const hits=page.locator('a[href*="/maps/place/"]')
 await hits.first().waitFor({timeout:7800})
 return hits.evaluateAll(els=>els.filter(el=>el.getClientRects().length).flatMap(el=>{
  const card=el.closest('[role=article]')||el.parentElement
  const content=card?.innerText||''
  const name=(el.ariaLabel||el.innerText).trim()
  const point=el.href.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/)
  const category=content.split('\n').find(v=>v.includes(' · '))?.split(' · ')[0]||''
  if(!point||!name||name.length>90||/赞助商|广告|Sponsored/i.test(content))return []
  return [{title:name,lat:+point[1],lng:+point[2],category:category.slice(0,28),url:el.href.split('?')[0]}]
 }).slice(0,18))
}
async function voyage(page,t){
 const resp=await page.goto('https://zh.wikivoyage.org/zh-cn/'+encodeURIComponent(t.to),{waitUntil:'domcontentloaded',timeout:12000})
 if(!resp.ok())return []
 const url=page.url()
 const rows=await page.locator('.listing,.vcard').evaluateAll(cards=>cards.flatMap(c=>{
  if(c.closest('table')||c.matches('.eat,.sleep,.drink,.buy'))return []
  const title=c.querySelector('.listing-name,.fn,b')?.innerText?.trim()||c.innerText.replace(/^\d+\s*/,'').split(/[（，。]/)[0].trim().slice(0,50)
  const pin=c.querySelector('a[data-lat][data-lon]')
  if(!pin||!/('see'|'do')/.test(pin.parentElement.title))return []
  const pair=[Number(pin.dataset.lat),Number(pin.dataset.lon)]
  if(!title||!pair||pair.length!==2||!pair.every(Number.isFinite)||!pair[0]||!pair[1])return []
  const info=c.querySelector('.listing-content')?.innerText?.trim().slice(0,45)
  return [{title,lat:pair[0],lng:pair[1],info}]
 }).slice(0,24))
 return rows.map(row=>({...row,url}))
}
export async function discover(page,t,p){
 if(p.name==='维基导游'){
  const found=await voyage(page,t)
  return found.length?{rows:found,status:'已返回'}:{rows:[],status:'暂无带坐标的景点'}
 }
 const topics=['热门旅游景点',ages(t).length?'亲子游乐园 动物园 水族馆':'历史建筑 博物馆','特色街区 市场 公园']
 const context=page.context()
 const tasks=topics.map(async(topic,i)=>{
  const view=i?await context.newPage():page
  try{return await onMap(view,t,topic)}catch{return []}
 })
 const chunks=await Promise.all(tasks)
 const rows=[]
 for(const item of chunks.flat()){
  if(rows.some(v=>v.title===item.title||dist(item,v)<0.09))continue
  rows.push(item)
 }
 const anchor=city(t.to)?.points[0]||town(t.to,iata(t.to))||rows[0]
 const nearby=rows.filter(p=>dist(anchor,p)<95).slice(0,Math.max(10,Math.min(days(t)*4,24)))
 return {rows:nearby,status:nearby.length?'已返回':'暂无可用地点'}
}
