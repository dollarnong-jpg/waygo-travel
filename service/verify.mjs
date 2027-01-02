import {reviewProfile} from './accounts.mjs'
import {remember} from './recent.mjs'
import {readFlight} from './flightCheck.mjs'
import {blocked,readHotel} from './sources.mjs'
import {setTimeout as delay} from 'node:timers/promises'

// The user handles any login or verification in the provider’s dedicated browser.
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
 let profile,opened=false,matched=[],last=''
 const status=s=>{if(last!==s){send(s);last=s}}
 try{
  status('正在准备平台窗口，请等待该平台查价结束')
  profile=await reviewProfile(chromium,p,()=>res.destroyed)
  const ctx=profile.context
  const page=ctx.pages()[0]||await ctx.newPage()
  page.setDefaultTimeout(2400)
  await page.goto(p.url,{waitUntil:'commit',timeout:18000})
  opened=true
  const until=Date.now()+240000
  status('已打开平台窗口，请核对搜索条件')
  while(!res.destroyed&&!page.isClosed()&&Date.now()<until){
   await delay(2200)
   if(page.isClosed()||res.destroyed)break
   try{
    if(await page.locator('input[type=password]:visible').count()){
     status('请在原站登录');continue
    }
    if(!resultPage(page.url(),p.url)){
     status(blocked(page.url(),'',200)||'等待返回搜索页');continue
    }
    const hint=await page.evaluate(()=>document.body?.innerText.slice(0,800)||'')
    if(!hint)continue
    const gate=blocked(page.url(),hint,200)
    if(gate){status(gate);continue}
    const got=await (p.kind===1?readFlight:readHotel)(page,p,t)
    if(got.rows.length){matched=got.rows;remember(p,t,{...got,at:Date.now()});send('已从原站回读',got.rows);return}
    status(got.status+' · 等待更新')
   }catch{/* A navigation after login can invalidate the current page. */}
  }
  send(page.isClosed()?'已关闭验证窗口':'未读到匹配报价，可在原站核对')
 }catch(e){send(e.message==='busy'?'该平台已有窗口，请先完成当前操作':'未能打开平台窗口，请稍后重试')}
 finally{
  await profile?.finish(opened,matched).catch(()=>send('无法保存平台资料，请检查本机目录'))
  busy=false
  res.end()
 }
}
