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
const wait=[],limit=4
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
  const {p,t,done}=wait.shift()
  active++
  clearTimeout(shutdown)
  ;(async()=>{
   let session,timeout
   try{
    const b=await getBrowser()
    session=await b.newContext({locale:p.name==='FlightConnections'?'en-US':'zh-CN',acceptDownloads:false,permissions:[],serviceWorkers:'block'})
    timeout=setTimeout(()=>session.close().catch(()=>{}),p.name==='Google Flights'?79000:['FlightConnections','Google 酒店'].includes(p.name)?54000:37000)
    // Isolated, unsigned browser, no personal cookies or form data.
    await session.route('**/*',route=>{
      const r=route.request(),u=new URL(r.url())
      const disallowed=u.protocol!=='https:'||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(u.hostname)
      if(disallowed||['font','media'].includes(r.resourceType()))return route.abort()
      return route.continue()
    })
    const page=await session.newPage()
    page.setDefaultTimeout(4200)
    return await lookup(page,p,t)
   }catch(err){
    return {status:err.name==='TimeoutError'||/closed/.test(err.message)?'查询超时':'暂时无法连接',rows:[]}
   }finally{clearTimeout(timeout);await session?.close().catch(()=>{})}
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
function query(p,t,refresh){
 const key=JSON.stringify([p.kind,p.name,t])
 for(const [k,job] of jobs)if(job.expires<Date.now())jobs.delete(k)
 const old=jobs.get(key)
 if(old&&(!refresh||Date.now()-old.created<(p.kind===1?5000:20000)||!old.finished))return old.promise
 if(wait.length>40)return Promise.resolve({status:'查询队列已满',rows:[],at:Date.now()})
 const job={created:Date.now(),expires:Infinity}
 job.promise=new Promise(done=>{wait.push({p,t,done});queue()}).then(r=>{
  remember(p,t,r)
  job.finished=true;job.expires=Date.now()+(r.rows.length||r.routes?.length?600000:p.kind===1?20000:90000)
  return r
 })
 jobs.set(key,job)
 return job.promise
}
async function handle(req,res){
 if(req.headers.host!==host+':'+port)return res.writeHead(403).end()
 const origin=req.headers.origin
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
  return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({service:'waygo',version:2}))
 }
 if(req.method==='GET'){
  const path=resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]))
  if(!path.startsWith(root)||!(await stat(path).catch(()=>null))?.isFile())return res.writeHead(404).end()
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'})[extname(path)]||'application/octet-stream')
  return res.end(await readFile(path))
 }
 if(!origin||req.method!=='POST'||!['/lookup','/verify'].includes(req.url)||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
 let body=''
 for await(const buf of req){body+=buf;if(body.length>4096)return res.writeHead(413).end()}
 const data=JSON.parse(body)
 const t={...criteria(data),keyword:data.kind===3?(data.keyword??''):''}
 if(!check(t)||![1,2,3,4].includes(data.kind))return res.writeHead(400).end()
 const list=providers(t)[data.kind]
 // Scope an explicit airport to flight lookups only, retaining the destination for other searches.
 if(data.kind===1){
  t.from=t.fromCode||t.from
  t.to=t.toCode||t.to
 }
 // Only fixed platform searches are accepted. No caller-supplied URLs.
 if(req.url==='/verify'){
  const p=list.find(p=>p.name===data.name&&[1,2].includes(p.kind)&&p.name!=='FlightConnections')
  if(!p)return res.writeHead(400).end()
  return verifyFlight(chromium,p,t,res)
 }
 const priority=['FlightConnections','Google Flights','Google 酒店','Headout','Google Maps','维基导游','去哪儿网','抖音','Booking.com','携程旅行','Trip.com','Klook 客路','小红书','Instagram']
 const order=n=>priority.includes(n)?priority.indexOf(n):99
 list.sort((a,b)=>order(a.name)-order(b.name))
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
   const reuse=p.kind===4&&p.name==='去哪儿网'
   const result=await query(reuse?{...p,kind:3}:p,t,data.refresh===true)
   const rows=reuse?result.rows.filter(row=>row.basis==='活动起价').map(({title,url})=>({title,url})):result.rows
   const previous=p.kind===1&&!rows.length?history(p,t):undefined
   if(!res.destroyed)res.write(JSON.stringify({...p,...result,rows,previous})+'\n')
  }
 }
 await Promise.all(Array.from({length:data.kind===1?3:2},worker))
 res.end()
}
http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(400);res.end()})).listen(port,host,()=>console.log('Waygo 本机查价服务 http://'+host+':'+port+'/'))
