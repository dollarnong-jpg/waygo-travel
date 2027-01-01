import {mediaSearch} from './media.mjs'
// Isolated public fare workers. A slow carrier should not hold the hotel or map queue.
import http from 'node:http'
import {createRequire} from 'node:module'
import {directSearch} from './directAir.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const host='127.0.0.1',port=47432
const cache=new Map(),waiting=[],running=new Set(),limited=new Map()
let browser,idle
function drain(){
 while(running.size<3){
  const slot=j=>j.source==='hotel'&&running.has('hotel')?'hotel2':j.source
  const i=waiting.findIndex(x=>!running.has(slot(x.job)))
  if(i<0)return
  const [{job,done}]=waiting.splice(i,1)
  const source=job.source
  const key=slot(job)
  running.add(key)
  clearTimeout(idle)
  async function run(){
   if(limited.get(source)>Date.now())return {rows:[],status:'官网限流，稍后重查'}
   let ctx,timer
   try{
    if(!browser)browser=chromium.launch({headless:true,executablePath:process.env.WAYGO_CHROME||undefined}).catch(e=>{browser=null;throw e})
    const b=await browser
    if(!b.isConnected()){browser=null;throw Error()}
    ctx=await b.newContext({locale:'zh-CN',acceptDownloads:false,permissions:[],serviceWorkers:'block'})
    timer=setTimeout(()=>ctx.close().catch(()=>{}),39000)
    const page=await ctx.newPage()
    page.setDefaultTimeout(4300)
    await ctx.route('**/*',route=>{
     const req=route.request(),u=new URL(req.url())
     if(u.protocol!=='https:'||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(u.hostname)||['media','font'].includes(req.resourceType()))return route.abort()
     return route.continue()
    })
    const result=await (job.city?mediaSearch:directSearch)(page,job)
    if(result.status.includes('限流'))limited.set(source,Date.now()+300000)
    return result
   }catch(e){return {rows:[],status:/closed|timeout/i.test(e.name+e.message)?'原站查询超时':'暂未连接原站'}}
   finally{clearTimeout(timer);await ctx?.close().catch(()=>{})}
  }
  run().then(done).finally(()=>{
   running.delete(key)
   drain()
   if(!running.size)idle=setTimeout(()=>{browser?.then(b=>b.close()).catch(()=>{});browser=null},60000)
  })
 }
}
function request(job,refresh){
 const key=job.city?JSON.stringify(job):job.source==='ume'?'ume':[job.source,job.a,job.b,job.date,job.people,job.childAges.join(',')].join(':')
 const now=Date.now()
 for(const [k,entry] of cache)if(entry.expires<now)cache.delete(k)
 const old=cache.get(key)
 if(old&&(!refresh||old.expires===Infinity||now-old.created<60000))return old.promise
 if(waiting.length>=20)return Promise.resolve({rows:[],at:now,status:'查询队列已满'})
 const item={created:now,expires:Infinity}
 item.promise=new Promise(done=>{waiting.push({job,done});drain()}).then(result=>{
  item.expires=Date.now()+(result.rows.length?(job.city?3600000:900000):job.source==='ume'?3600000:120000)
  return {...result,at:Date.now()}
 })
 cache.set(key,item)
 return item.promise
}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin
 if(req.headers.host!==host+':'+port||!['https://dollarnong-jpg.github.io','http://127.0.0.1:47431'].includes(origin))return res.writeHead(403).end()
 res.setHeader('Access-Control-Allow-Origin',origin)
 res.setHeader('Access-Control-Allow-Private-Network','true')
 res.setHeader('Access-Control-Allow-Headers','Content-Type')
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
 res.setHeader('Cache-Control','no-store')
 if(req.method==='OPTIONS')return res.writeHead(204).end()
 if(req.method!=='POST'||!['/air','/media'].includes(req.url)||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
 try{
  let text=''
  for await(const buf of req){text+=buf;if(text.length>1200)throw Error()}
  const {a,b,date,source,refresh,city,title,people=1,childAges=[]}=JSON.parse(text)
  if(req.url==='/media'){
   const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n&&!/[\x00-\x1f]/.test(s)
   if(!['videos','hotel','sight'].includes(source)||!valid(city,60)||source!=='videos'&&!valid(title,120))throw Error()
   const result=await request({city,source,title:source==='videos'?'':title},false)
   return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result))
  }
  if(!['9C','GX','ly','ume'].includes(source)||![a,b].every(c=>typeof c==='string'&&/^[A-Z]{3}$/.test(c))||a===b||typeof date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(date)||new Date(date).toISOString().slice(0,10)!==date)throw Error()
  if(!Number.isInteger(people)||people<1||people>16||!Array.isArray(childAges)||childAges.length>16||childAges.some(age=>!Number.isInteger(age)||age<0||age>17))throw Error()
  const result=await request({a,b,date,source,people,childAges},refresh===true)
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result))
 }catch{res.writeHead(400).end()}
})
server.on('error',error=>{if(error.code!=='EADDRINUSE')throw error})
server.listen(port,host)
