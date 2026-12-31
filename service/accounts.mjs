import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {platforms,providerAccount} from '../src/platforms.js'

// Keep browser profiles outside the project and the published site. Never read login fields or export cookies.
const root=join(homedir(),'Library','Application Support','Waygo','profiles')
const folder=a=>join(root,a.id)
const flag=a=>join(folder(a),'waygo-enabled')
const enabled=new Map(),active=new Map(),checks=new Map()
for(const a of platforms){
 const time=Number(await readFile(flag(a),'utf8').catch(()=>0))
 if(time>0)enabled.set(a.id,time)
}
let current=null,changing=false
export const connected=name=>enabled.has(providerAccount(name)?.id)
export function noteResult(p,r){
 const a=providerAccount(p.name)
 if(!a||!enabled.has(a.id))return
 if(/验证|登录/.test(r.status))checks.set(a.id,'平台要求再次验证')
 else if(r.rows.length)checks.set(a.id,'已读到结果')
}
function summary(){
 return {open:current?.id||'',profiles:platforms.map(({id})=>({id,enabled:enabled.get(id)||0,status:checks.get(id)||'',busy:active.has(id)}))}
}
const settings={locale:'zh-CN',acceptDownloads:false,permissions:[],serviceWorkers:'block',timeout:16000}
async function openAccount(chromium,a){
 if(current||active.has(a.id))throw Error('该平台正在查价或已有登录窗口，请稍后再试')
 await mkdir(folder(a),{recursive:true,mode:0o700})
 const context=await chromium.launchPersistentContext(folder(a),{...settings,headless:false,executablePath:process.env.WAYGO_VISIBLE_CHROME||undefined})
 current={id:a.id,context}
 context.once('close',()=>{if(current?.context===context)current=null})
 const page=context.pages()[0]||await context.newPage()
 const login={ctrip:'https://passport.ctrip.com/user/login',meituan:'https://i.meituan.com/awp/h5/hotel/search/search.html',qunar:'https://user.qunar.com/passport/login.jsp'}
 await page.goto(login[a.id]||'https://'+a.domain+'/',{waitUntil:'commit',timeout:15000}).catch(()=>{})
}
export async function manage(chromium,data){
 if(data.action==='list')return summary()
 const a=platforms.find(x=>x.id===data.id)
 if(!a||changing)return {error:'正在处理其他操作，请稍后重试'}
 changing=true
 try{
  if(data.action==='open')await openAccount(chromium,a)
  else if(['save','cancel'].includes(data.action)){
   if(current?.id!==a.id)return {error:'请先打开平台窗口，登录后保留窗口并回到这里确认'}
   await current.context.close()
   current=null
   if(data.action==='save'){
    const time=Date.now()
    await writeFile(flag(a),String(time),{mode:0o600})
    enabled.set(a.id,time);checks.delete(a.id)
   }
  }else if(data.action==='forget'){
   if(current?.id===a.id||active.has(a.id))return {error:'请先关闭登录窗口并等待该平台查询结束'}
   // This explicit local action can only remove one listed Waygo profile.
   await rm(folder(a),{recursive:true,force:true})
   enabled.delete(a.id);checks.delete(a.id)
  }else return {error:'未知操作'}
  return summary()
 }catch(e){return {error:e.message.startsWith('该平台')?e.message:'操作失败，请检查专用浏览器是否已关闭'}}
 finally{changing=false}
}
// One Chromium process per opted-in platform, with separate tabs per query.
export async function acquire(chromium,p,anonymous){
 const a=providerAccount(p.name)
 if(!a||!enabled.has(a.id)){
  const session=await (await anonymous()).newContext({...settings,locale:p.name==='FlightConnections'?'en-US':'zh-CN'})
  return {session,release:()=>session.close()}
 }
 if(current?.id===a.id)throw Error('login')
 let item=active.get(a.id)
 if(item?.closing){await item.closing;return acquire(chromium,p,anonymous)}
 if(!item){
  item={count:0,ready:chromium.launchPersistentContext(folder(a),{...settings,headless:true,executablePath:process.env.WAYGO_VISIBLE_CHROME||undefined})}
  active.set(a.id,item)
 }
 item.count++
 let session
 try{session=await item.ready}catch(e){active.delete(a.id);throw e}
 const release=async()=>{
  if(--item.count)return
  item.closing=session.close().catch(()=>{}).finally(()=>active.delete(a.id))
  await item.closing
 }
 return {session,release,profile:true}
}
