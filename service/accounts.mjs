import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {platforms,providerAccount,accountAction} from '../src/platforms.js'

// Keep browser profiles outside the project and the published site. Never read login fields or export cookies.
const root=join(homedir(),'Library','Application Support','Waygo','profiles')
const folder=a=>join(root,a.id)
const flag=a=>join(folder(a),'waygo-enabled')
const versions=new Map()
export const profileVersion=name=>versions.get(providerAccount(name)?.id)||0
const enabled=new Map(),active=new Map(),checks=new Map()
const challenges=new Map()
const reviewing=new Set()
const busy=id=>reviewing.has(id)||!!active.get(id)?.count
export let revision=Date.now()
export function challengeFor(id){
 const record=challenges.get(id)
 if(!record||record.until<Date.now())return
 return record
}
for(const a of platforms){
 const time=Number(await readFile(flag(a),'utf8').catch(()=>0))
 if(time>0)enabled.set(a.id,time)
}
let current=null,changing=null
export const connected=name=>enabled.has(providerAccount(name)?.id)
export function noteResult(p,r){
 const a=providerAccount(p.name)
 if(!a||!enabled.has(a.id))return
 const prev=challengeFor(a.id)
 if(accountAction(r.status)){
  // Only revisit an application-generated search, never a redirect or a login token.
  const u=new URL(p.url),domain=a.domain.replace(/^www\./,'')
  if(u.protocol!=='https:'||!(u.hostname===domain||u.hostname.endsWith('.'+domain)))return
  if(!prev||p.kind<=prev.kind)challenges.set(a.id,{url:p.url,kind:p.kind,until:Date.now()+1800000})
  checks.set(a.id,'平台要求再次验证')
 }else if(r.rows.length&&(!prev||prev.url===p.url)){
  checks.set(a.id,'已读到结果')
  challenges.delete(a.id)
 }
}
function summary(){
 const profiles=platforms.map(({id})=>{
  const pending=challengeFor(id)?.kind
  const status=pending||checks.get(id)==='已读到结果'?checks.get(id):''
  return {id,enabled:enabled.get(id)||0,pending,status,busy:busy(id)}
 })
 return {open:current?.id||'',profiles}
}
const settings={locale:'zh-CN',acceptDownloads:false,permissions:[],serviceWorkers:'block',timeout:16000}
async function enable(a){
 const time=Date.now()
 await writeFile(flag(a),String(time),{mode:0o600})
 enabled.set(a.id,time)
 checks.delete(a.id)
 challenges.delete(a.id)
 versions.set(a.id,time)
 revision=time
}
function closeIdle(id,item=active.get(id)){
 if(!item||item.count)return
 if(item.closing)return item.closing
 clearTimeout(item.timer)
 item.closing=item.ready.then(ctx=>ctx.close()).catch(()=>{}).finally(()=>{
  if(active.get(id)===item)active.delete(id)
 })
 return item.closing
}
async function visibleProfile(chromium,a){
 await closeIdle(a.id)
 await mkdir(folder(a),{recursive:true,mode:0o700})
 return chromium.launchPersistentContext(folder(a),{...settings,headless:false,executablePath:process.env.WAYGO_VISIBLE_CHROME||undefined})
}
// The search page and the login centre use the same per-provider directory.
// Reserve it before awaiting launch, including while other lookups drain.
export async function reviewProfile(chromium,p,cancelled){
 const a=providerAccount(p.name)
 if(!a||changing===a.id||current?.id===a.id||reviewing.has(a.id))throw Error('busy')
 const u=new URL(p.url),domain=a.domain.replace(/^www\./,'')
 if(u.protocol!=='https:'||!(u.hostname===domain||u.hostname.endsWith('.'+domain)))throw Error('domain')
 reviewing.add(a.id)
 try{
  while(active.get(a.id)?.count){
   if(cancelled())throw Error('cancelled')
   await new Promise(resolve=>setTimeout(resolve,250))
  }
  if(cancelled())throw Error('cancelled')
  const context=await visibleProfile(chromium,a)
  return {context,finish:async(opened,rows=[])=>{
   try{
    await context.close().catch(()=>{})
    if(opened){
     if(!enabled.has(a.id))await enable(a)
     if(rows.length)noteResult(p,{rows,status:'已返回'})
     revision=Date.now()
     versions.set(a.id,revision)
    }
   }finally{reviewing.delete(a.id)}
  }}
 }catch(e){reviewing.delete(a.id);throw e}
}
async function openAccount(chromium,a){
 if(current||busy(a.id))throw Error('该平台正在查价或已有登录窗口，请稍后再试')
 const context=await visibleProfile(chromium,a)
 current={id:a.id,context}
 context.once('close',()=>{if(current?.context===context)current=null})
 const page=context.pages()[0]||await context.newPage()
 const login={ctrip:'https://passport.ctrip.com/user/login',meituan:'https://i.meituan.com/awp/h5/hotel/search/search.html',qunar:'https://user.qunar.com/passport/login.jsp'}
 await page.goto(challengeFor(a.id)?.url||(!enabled.has(a.id)&&login[a.id])||'https://'+a.domain+'/',{waitUntil:'commit',timeout:15000}).catch(()=>{})
}
export async function manage(chromium,data){
 if(data.action==='list')return summary()
 const a=platforms.find(x=>x.id===data.id)
 if(!a||changing)return {error:'正在处理其他操作，请稍后重试'}
 changing=a.id
 try{
  if(data.action==='open')await openAccount(chromium,a)
  else if(['save','cancel'].includes(data.action)){
   if(current?.id!==a.id)return {error:'请先打开平台窗口，登录后保留窗口并回到这里确认'}
   await current.context.close()
   current=null
   if(data.action==='save')await enable(a)
  }else if(data.action==='forget'){
   if(current?.id===a.id||busy(a.id))return {error:'请先关闭登录窗口并等待该平台查询结束'}
   await closeIdle(a.id)
   // This explicit local action can only remove one listed Waygo profile.
   await rm(folder(a),{recursive:true,force:true})
   enabled.delete(a.id);checks.delete(a.id);challenges.delete(a.id);revision=Date.now();versions.set(a.id,revision)
  }else return {error:'未知操作'}
  return summary()
 }catch(e){return {error:e.message.startsWith('该平台')?e.message:'操作失败，请检查专用浏览器是否已关闭'}}
 finally{changing=null}
}
// One Chromium process per opted-in platform, with separate tabs per query.
export async function acquire(chromium,p,anonymous){
 const a=providerAccount(p.name)
 if(a&&(current?.id===a.id||reviewing.has(a.id)||changing===a.id))throw Error('login')
 if(!a||!enabled.has(a.id)){
  const session=await (await anonymous()).newContext({...settings,locale:p.name==='FlightConnections'?'en-US':'zh-CN'})
  return {session,release:()=>session.close()}
 }
 let item=active.get(a.id)
 if(item?.closing){await item.closing;return acquire(chromium,p,anonymous)}
 if(!item){
  item={count:0,ready:chromium.launchPersistentContext(folder(a),{...settings,headless:true,executablePath:process.env.WAYGO_VISIBLE_CHROME||undefined})}
  active.set(a.id,item)
 }
 clearTimeout(item.timer)
 item.count++
 let session
 try{session=await item.ready}catch(e){if(active.get(a.id)===item)active.delete(a.id);throw e}
 if(!item.watching){
  item.watching=true
  session.once('close',()=>{if(!item.closing&&active.get(a.id)===item)active.delete(a.id)})
 }
 const release=async()=>{
  if(--item.count)return
  if(active.get(a.id)!==item)return
  // Keep session-only state warm between tabs and repeat searches. Persistent
  // site data stays in the profile after idle eviction and app restarts.
  item.timer=setTimeout(()=>closeIdle(a.id,item),15*60000).unref()
  item.idleAt=Date.now()
  const idle=[...active].filter(([,x])=>!x.count&&!x.closing).sort((a,b)=>a[1].idleAt-b[1].idleAt)
  for(const [id,x] of idle.slice(0,-4))closeIdle(id,x)
 }
 return {session,release,profile:true}
}
