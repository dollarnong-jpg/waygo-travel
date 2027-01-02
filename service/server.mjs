import './directServer.mjs'
import {packages,packageSources} from './packages.mjs'
import {translate} from './translation.mjs'
import {acquire,connected,manage,noteResult,revision,profileVersion} from './accounts.mjs'
import {localService} from '../src/platforms.js'
import {remember,history} from './recent.mjs'
import {verifyFlight} from './verify.mjs'
import http from 'node:http'
import {createRequire} from 'node:module'
import {readFile,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,resolve,sep} from 'node:path'
import {providers,days} from '../src/core.js'
import {validAges,criteria} from '../src/search.js'
import {lookup} from './sources.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const port=47431,host='127.0.0.1'
const origins=new Set(['https://dollarnong-jpg.github.io','http://127.0.0.1:'+port])
const root=fileURLToPath(new URL('../docs/',import.meta.url))
const jobs=new Map()
const wait=[],limit=6,restricted=new WeakSet()
let active=0,browser,shutdown
async function getBrowser(){
 if(!browser){
  browser=chromium.launch({headless:true,executablePath:process.env.WAYGO_CHROME||undefined})
  const creating=browser
  browser.then(b=>b.once('disconnected',()=>{if(browser===creating)browser=null})).catch(()=>{browser=null})
 }
 return browser
}
function queue(){
 while(active<limit&&wait.length){
  const {p,t,done,emit}=wait.shift()
  active++
  clearTimeout(shutdown)
  ;(async()=>{
   let session,timeout,release,page
   try{
    const lease=await acquire(chromium,p,getBrowser)
    ;({session,release}=lease)
    timeout=setTimeout(()=>(lease.profile?page?.close():session.close())?.catch(()=>{}),p.name==='Google Flights'?79000:p.name==='12Go'?43000:['FlightConnections','Google 酒店'].includes(p.name)?54000:31000)
    if(!restricted.has(session)){
     restricted.add(session)
     await session.route('**/*',route=>{
      const r=route.request(),u=new URL(r.url())
      const disallowed=u.protocol!=='https:'||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(u.hostname)
      if(disallowed||['font','media'].includes(r.resourceType()))return route.abort()
      return route.continue()
    })
    }
    page=await session.newPage()
    page.setDefaultTimeout(4200)
    return {...await lookup(page,p,t,emit),reused:!!lease.profile}
   }catch(err){
    if(err.message==='login')return {status:'正在登录，完成后请重新查价',rows:[]}
    return {status:err.name==='TimeoutError'||/closed/.test(err.message)?'查询超时':'暂时无法连接',rows:[]}
   }finally{clearTimeout(timeout);await page?.close().catch(()=>{});await release?.().catch(()=>{})}
  })().then(r=>done({...r,at:Date.now()})).finally(()=>{
   active--;queue()
   if(!active)shutdown=setTimeout(async()=>{const current=browser;browser=null;await current?.then(b=>b.close()).catch(()=>{})},60000)
  })
 }
}
function check(t){
 const str=s=>typeof s==='string'&&s.trim()&&s.length<=80
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)
 return str(t.from)&&str(t.to)&&typeof t.keyword==='string'&&t.keyword.length<=90&&date(t.start)&&date(t.end)&&days(t)>=2&&days(t)<=91&&Number.isInteger(t.people)&&t.people>=1&&t.people<=16&&Number.isInteger(t.rooms)&&t.rooms>0&&t.rooms<=t.people&&validAges(t)&&t.childAges.length<=16
}
function query(p,t,refresh,notify){
 const version=profileVersion(p.name)
 const key=JSON.stringify([p.kind,p.name,t,version])
 for(const [k,job] of jobs)if(job.expires<Date.now())jobs.delete(k)
 const old=jobs.get(key)
 if(old&&(!refresh||Date.now()-old.created<4000||!old.finished)){
  if(!old.finished){old.listeners.add(notify);if(old.partial)notify(old.partial)}
  return old.promise
 }
 if(wait.length>40)return Promise.resolve({status:'查询队列已满',rows:[],at:Date.now()})
 const job={created:Date.now(),expires:Infinity,listeners:new Set([notify])}
 const emit=(rows,refs)=>{
  if(!rows.length&&!refs?.length)return
  job.partial=refs?{status:'正在补查另一程',refs,rows:[],at:Date.now(),partial:true}:{status:'列表已到，正在核对商家',rows,at:Date.now(),partial:true}
  for(const listener of job.listeners)listener(job.partial)
 }
 job.promise=new Promise(done=>{wait.push({p,t,done,emit});queue()}).then(r=>{
  job.listeners.clear()
  if(!r.refs?.length&&job.partial?.refs)r={...r,refs:job.partial.refs,status:'已读取部分单程参考价'}
  if(!r.rows.length&&job.partial?.rows.length)r={...r,rows:job.partial.rows,status:'商户明细未完整返回'}
  delete job.partial
  if(version===profileVersion(p.name))noteResult(p,r)
  remember(p,t,r)
  job.finished=true;job.expires=Date.now()+(r.rows.length||r.routes?.length||r.refs?.length?600000:p.kind===1?20000:90000)
  return r
 })
 jobs.set(key,job)
 return job.promise
}
async function handle(req,res){
 if(req.headers.host!==host+':'+port)return res.writeHead(403).end()
 const origin=req.headers.origin
 res.setHeader('X-Frame-Options','DENY')
 if(req.url==='/accounts'&&origin!==localService)return res.writeHead(403).end()
 if(origin&&!origins.has(origin))return res.writeHead(403).end()
 res.setHeader('Cache-Control','no-store')
 if(origin){
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Access-Control-Allow-Private-Network','true')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')
 }
 if(req.method==='OPTIONS')return res.writeHead(204).end()
 if(req.method==='GET'&&req.url==='/health'){
  return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({service:'waygo',version:5,revision}))
 }
 if(req.method==='GET'){
  const pathname=req.url.split('?')[0]
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname))
  if(!path.startsWith(root)||!(await stat(path).catch(()=>null))?.isFile())return res.writeHead(404).end()
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'})[extname(path)]||'application/octet-stream')
  return res.end(await readFile(path))
 }
 if(!origin||req.method!=='POST'||!['/lookup','/verify','/accounts','/translate'].includes(req.url)||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
 let body=''
 for await(const buf of req){body+=buf;if(body.length>4096)return res.writeHead(413).end()}
 const data=JSON.parse(body)
 if(req.url==='/translate'){
  const text=await translate(data)
  return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({text}))
 }
 if(req.url==='/accounts'){
  const result=await manage(chromium,data)
  return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result))
 }
 const t={...criteria(data),keyword:data.kind===3?(data.keyword??''):''}
 if(!check(t)||![1,2,3,4,5].includes(data.kind))return res.writeHead(400).end()
 const list=data.kind===5?packageSources(t):providers(t)[data.kind]
 if(req.url==='/lookup'&&data.only){
  const target=list.find(p=>p.name===data.only)
  if(!target)return res.writeHead(400).end()
  if(Number.isFinite(data.since)&&profileVersion(target.name)<=data.since)return res.writeHead(200).end()
  list.splice(0,list.length,target)
 }
 // Scope an explicit airport to flight lookups only, retaining the destination for other searches.
 if(data.kind===1){
  t.from=t.fromCode||t.from
  t.to=t.toCode||t.to
 }
 // Only fixed platform searches are accepted. No caller-supplied URLs.
 if(req.url==='/verify'){
  const p=list.find(p=>p.name===data.name&&[1,2].includes(p.kind)&&!['FlightConnections','12Go'].includes(p.name))
  if(!p)return res.writeHead(400).end()
  return verifyFlight(chromium,p,t,res)
 }
 const priority=['12Go','FlightConnections','Google Flights','Google 酒店','携程旅行','去哪儿网','Trip.com','美团','Headout','Google Maps','维基导游','抖音','Booking.com','Klook 客路','小红书','Instagram']
 const order=n=>n==='12Go'||n==='FlightConnections'?-9:/^Google (Flights|酒店)$/.test(n)?-10:connected(n)?-1:priority.includes(n)?priority.indexOf(n):99
 if(data.kind!==5)list.sort((a,b)=>order(a.name)-order(b.name))
 res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'})
 res.flushHeaders()
 if([1,2].includes(data.kind))for(const p of list){
  const previous=history(p,t)
  if(previous)res.write(JSON.stringify({...p,preview:true,previous,rows:[]})+'\n')
 }
 // Each worker starts the next provider as soon as its own previous request finishes.
 async function worker(){
  while(list.length&&!res.destroyed){
   const p=list.shift()
   if(data.kind===5){
    const trip=p.name==='去哪儿网'?{...t,keyword:t.to+'一日游'}:t
    const r=await query(p,trip,data.refresh===true,()=>{})
    if(!res.destroyed)res.write(JSON.stringify({...p,kind:5,...packages(p,r)})+'\n')
    continue
   }
   const reuse=p.kind===4&&p.name==='去哪儿网'
   const send=result=>{if(!res.destroyed)res.write(JSON.stringify({...p,...result})+'\n')}
   const result=await query(reuse?{...p,kind:3}:p,t,data.refresh===true,send)
   const rows=reuse?result.rows.filter(row=>row.basis==='活动起价').map(({title,url})=>({title,url})):result.rows
   const previous=p.kind===1&&!rows.length?history(p,t):undefined
   send({...result,rows,previous})
  }
 }
 await Promise.all(Array.from({length:data.kind<=2?4:data.kind===5?3:2},worker))
 res.end()
}
http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(400);res.end()})).listen(port,host,()=>console.log('Waygo 本机查价服务 http://'+host+':'+port+'/'))
