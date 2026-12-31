import {highlights,ranked} from '../src/media.js'
import {dist,hasPos} from '../src/core.js'
import {town} from '../src/geography.js'
import {city,iata} from '../src/places.js'

const simplify=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'')
export function locate(job,name,url,photo){
 const match=url.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/)
 const same=simplify(name)===simplify(job.title)
 if(!match||!name||!same)return []
 const pos={lat:Number(match[1]),lng:Number(match[2])}
 const center=city(job.city)?.points[0]||town(job.city,iata(job.city))
 if(!hasPos(pos)||Math.abs(pos.lat)>90||Math.abs(pos.lng)>180||center&&dist(center,pos)>100)return []
 return [{...pos,title:job.title,url:url.split('?')[0],photo:/^https:\/\/lh\d+\.googleusercontent\.com\//.test(photo)?photo:''}]
}
async function place(page,job){
 const dest=encodeURIComponent(job.city+' '+job.title)
 await page.goto('https://www.google.com/maps/search/'+dest+'?hl=zh-CN',{waitUntil:'domcontentloaded',timeout:14000})
 await page.locator('h1,a[href*="/maps/place/"]').first().waitFor({timeout:6500}).catch(()=>{})
 await page.waitForURL(/!3d-?[\d.]+!4d-?[\d.]+/,{waitUntil:'commit',timeout:4800}).catch(()=>{})
 const photo=await page.locator('[jsaction*="heroHeaderImage"] img').first().getAttribute('src',{timeout:900}).catch(()=>'')
 const rows=locate(job,(await page.locator('h1').allTextContents())[0]||'',page.url(),photo)
 if(!rows.length){
  const cards=await page.locator('a[href*="/maps/place/"]').evaluateAll(els=>els.filter(a=>a.getClientRects().length).map(a=>({name:a.ariaLabel||'',url:a.href})))
  const matches=cards.flatMap(c=>locate(job,c.name,c.url,''))
  if(matches.length===1)rows.push(matches[0])
 }
 return {rows,status:rows.length?'位置已匹配':'未匹配到同名地点'}
}
async function videos(page,job){
 const term=job.city+'旅行攻略'
 await page.goto('https://search.bilibili.com/video?keyword='+encodeURIComponent(term)+'&order=click',{waitUntil:'domcontentloaded',timeout:14500})
 const links=page.locator('a[href*="bilibili.com/video/"]:has(h3)')
 await links.first().waitFor({timeout:7000}).catch(()=>{})
 const hits=await links.evaluateAll(els=>els.filter(a=>a.getClientRects().length).map(a=>({id:a.href.match(/\/video\/(BV\w{10})/)?.[1],title:a.innerText})))
 const ids=[...new Set(hits.filter(q=>q.id&&q.title.toLowerCase().includes(job.city.toLowerCase())).map(q=>q.id))].slice(0,6)
 const rows=[]
 for(const id of ids){
  try{
   const r=await fetch('https://api.bilibili.com/x/web-interface/view?bvid='+id,{signal:AbortSignal.timeout(3500)})
   if(r.status===429||r.status===403)break
   const {data:v,code}=await r.json()
   if(code===-412)break
   if(v?.bvid!==id||!v.title.toLowerCase().includes(job.city.toLowerCase())||!Number.isSafeInteger(v.stat?.view)||!Number.isSafeInteger(v.stat.like))continue
   rows.push({title:v.title,name:'哔哩哔哩',author:v.owner?.name,views:v.stat.view,likes:v.stat.like,url:'https://www.bilibili.com/video/'+id+'/',summary:highlights({title:v.title,description:[...(v.pages?.length>1?v.pages.map(p=>p.part):[]),v.desc].join('。')}),video:true,id})
  }catch{}
 }
 return {rows:ranked(rows),status:rows.length?'已读取作品数据':'暂未读到公开播放量'}
}
export const mediaSearch=(page,job)=>job.source==='videos'?videos(page,job):place(page,job)
