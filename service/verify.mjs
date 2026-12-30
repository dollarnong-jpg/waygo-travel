import {remember} from './recent.mjs'
import {readFlight} from './flightCheck.mjs'
import {blocked,readHotel} from './sources.mjs'
import {setTimeout as delay} from 'node:timers/promises'

// A user starts this temporary window. No shared profile, stored cookies or automated challenges.
let busy=false
export function resultPage(url,original){
 const u=new URL(url),source=new URL(original)
 return u.protocol==='https:'&&u.origin===source.origin&&
  !/login|account|captcha|verification|checkout|payment|passport|profile|\/sorry/i.test(u.pathname)&&
  u.pathname.split('/').filter(Boolean)[0]===source.pathname.split('/').filter(Boolean)[0]
}
export async function verifyFlight(chromium,p,t,res){
 const send=(status,rows=[])=>{
  if(!res.destroyed)res.write(JSON.stringify({...p,status,rows,at:Date.now()})+'\n')
 }
 res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'})
 if(busy){send('请先完成当前验证');return res.end()}
 busy=true
 let browser,last=''
 const status=s=>{if(last!==s){send(s);last=s}}
 try{
  status('正在打开原站窗口')
  browser=await chromium.launch({headless:false,executablePath:process.env.WAYGO_VISIBLE_CHROME||undefined,timeout:15000})
  const ctx=await browser.newContext({locale:'zh-CN',acceptDownloads:false,permissions:[],serviceWorkers:'block'})
  const page=await ctx.newPage()
  page.setDefaultTimeout(2400)
  await page.goto(p.url,{waitUntil:'commit',timeout:18000})
  const until=Date.now()+240000
  status('请在新窗口完成验证并确认搜索条件')
  while(!res.destroyed&&!page.isClosed()&&Date.now()<until){
   await delay(2200)
   if(page.isClosed()||res.destroyed)break
   try{
    if(!resultPage(page.url(),p.url)||await page.locator('input[type=password]:visible').count()){
     status('等待原站验证后返回搜索页');continue
    }
    const hint=await page.evaluate(()=>document.body?.innerText.slice(0,800)||'')
    if(!hint||blocked(page.url(),hint,200)){status('请在原站完成验证');continue}
    const got=await (p.kind===1?readFlight:readHotel)(page,p,t)
    if(got.rows.length){remember(p,t,{...got,at:Date.now()});send('已从原站回读',got.rows);return}
    status(got.status+' · 等待更新')
   }catch{/* A navigation after login can invalidate the current page. */}
  }
  send(page.isClosed()?'已关闭验证窗口':'未读到匹配报价，可在原站核对')
 }catch{send('未能打开验证窗口，请用原站链接')}
 finally{
  await browser?.close().catch(()=>{})
  busy=false
  res.end()
 }
}
