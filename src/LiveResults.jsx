import Official,{useOfficial} from './CarrierQuotes'
import Chinese from './Chinese'
import {accountsURL,accountAction} from './platforms'
import Supply,{canonical} from './Supply'
import {flightTitle} from './airports'
import {withMeals} from './meals'
import HotelOffers from './HotelOffers'
import FlightRoutes from './FlightRoutes'
import React,{useEffect,useState,useRef} from 'react'
import {ArrowUpRight,RefreshCw,Plus,LoaderCircle,Globe,ChevronDown} from 'lucide-react'
import {combine} from './itinerary'
import {plan,hasPos} from './core'
import {city} from './places'
import {criteria,ages} from './search'
import {categories,cleanURL,days,providers} from './core'
import {iata} from './places'
import './live.css'

const address='http://127.0.0.1:47431'
const clock=at=>new Date(at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})
export async function query(t,kind,refresh,signal,receive,name,only,since){
 const r=await fetch(address+(name?'/verify':'/lookup'),{method:'POST',signal,headers:{'Content-Type':'application/json'},
 body:JSON.stringify({...criteria(t),kind,name,only,since,keyword:kind===3?t.keyword:'',refresh})})
 if(!r.ok)throw Error('request')
 const reader=r.body.getReader(),decoder=new TextDecoder()
 let pending=''
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  pending+=decoder.decode(value,{stream:true})
  const lines=pending.split('\n')
  pending=lines.pop()
  for(const line of lines)if(line.trim())receive(JSON.parse(line))
 }
}
function LiveGroup({t,kind,tab,rates,fmt,edit,adopt,batch,extension,searching,patch,notify}){
 const sources=providers(t)[kind]
 const verification=useRef(null)
 const [seller,pickSeller]=useState('')
 const [verifying,mark]=useState('')
 useEffect(()=>()=>verification.current?.abort(),[])
 async function verify(name){
  if(verification.current)return
  const ctrl=new AbortController()
  verification.current=ctrl;mark(name)
  let closed=false
  try{
   await query(t,kind,false,ctrl.signal,item=>{
    if(item.name!==name||ctrl.signal.aborted)return
    closed=item.status==='已关闭验证窗口'
    set(prev=>({...prev,[name]:{...item,reused:prev[name]?.reused,previous:prev[name]?.previous}}))
    if(item.rows.length){
     const list=item.rows.map(q=>({...q,name:q.seller||name,at:item.at,url:cleanURL(q.url||item.url)}))
     patch(current=>({market:{...current.market,[kind]:{...current.market?.[kind],[name]:list}}}))
     notify('已回读 '+list.length+' 条原站报价')
    }
   },name)
   if(closed&&!ctrl.signal.aborted){
    set(prev=>({...prev,[name]:{...prev[name],status:'正在复用平台资料重新查询'}}))
    await query(t,kind,true,ctrl.signal,item=>{
     if(!ctrl.signal.aborted&&!item.preview)receive(item)
    },undefined,name)
   }
  }catch{if(!ctrl.signal.aborted)notify('验证窗口连接失败，请重新启动本机查价服务')}
  finally{verification.current=null;mark('')}
 }
 const [generation,refresh]=useState(0),[state,set]=useState({}),[phase,stage]=useState('loading'),[expanded,expand]=useState(false)
 const keyword=kind===3?t.keyword||'':''
 function receive(item){
    if(item.kind!==kind||!sources.some(s=>s.name===item.name))return
    if(!item.preview)set(prev=>({...prev,[item.name]:item}))
    if(item.partial)return
    if(kind===2&&item.preview){
     const list=item.previous.rows.map(q=>({...q,name:q.seller,at:item.previous.at,url:cleanURL(q.url||item.url),basis:'历史每晚价，未复核'}))
     patch(current=>({market:{...current.market,2:{...current.market?.[2],[item.name]:list}}}))
    }else if(kind===1&&item.name==='12Go'){
     if(item.refs?.length)patch({airRefs:item.refs.map(q=>({...q,at:item.at}))})
    }else if(kind===1&&item.name==='FlightConnections'){
     if(item.routes?.length)patch({flightRoutes:item.routes,routeAt:item.at})
    }else if(kind===1&&!item.rows.length&&item.previous?.rows.length){
     const list=item.previous.rows.map(row=>({...row,name:item.name,url:cleanURL(row.url||item.url),at:item.previous.at,basis:'历史'+row.basis+'，未复核'}))
     patch(current=>({market:{...current.market,1:{...current.market?.[1],[item.name]:list}}}))
    }else if(kind===2&&item.name==='Google 酒店'&&!item.rows.some(q=>q.seller)){
     const list=item.rows.filter(q=>q.price>0&&q.currency).map(q=>({...q,name:item.name,at:item.at,url:cleanURL(q.url||item.url)}))
     patch(current=>{
      const prior=(current.market?.[2]?.[item.name]||[]).filter(q=>q.seller&&(q.currency!=='CNY'||q.price>=10)&&q.at>Date.now()-86400000).map(q=>({...q,basis:'历史每晚价，未复核'}))
      return {market:{...current.market,2:{...current.market?.[2],[item.name]:[...prior,...list]}}}
     })
    }else if(kind<4&&(kind!==1||item.rows.length)){
     const list=item.rows.filter(q=>q.price>0&&q.currency).map(q=>({...q,name:q.seller||item.name,at:item.at,url:cleanURL(q.url||item.url),keyword}))
     patch(current=>({market:{...current.market,[kind]:{...current.market?.[kind],[item.name]:list.slice(0,30)}}}))
    }else if(item.rows.length&&!item.rows.some(hasPos)){
     patch(current=>({guides:{...current.guides,[item.name]:item.rows.slice(0,24).map(q=>({title:q.title,url:cleanURL(q.url||item.url),name:item.name,at:item.at,likes:q.likes,views:q.views,summary:q.summary,video:q.video}))}}))
    }
    if(kind===4&&item.rows.some(hasPos)){
     const points=item.rows.filter(hasPos).map(q=>({name:q.title,lat:q.lat,lng:q.lng,category:q.category,info:q.info,url:cleanURL(q.url),source:item.name}))
     patch(current=>{
      const discovered=combine({...current,wiki:[]},points)
      const existing=current.stops.flat().filter(p=>!p.meal).length
      const auto=!current.edited&&!current.routeVersion&&(!existing||discovered.length>existing&&existing<days(current)*current.pace)
      return {discovered,loading:false,...(auto?{stops:withMeals(plan(discovered,days(current),current.pace),current.stops)}:{})}
     })
    }
 }
 useEffect(()=>{
  const ctrl=new AbortController()
  stage('loading');set({});expand(false);pickSeller('')
  const timer=setTimeout(()=>{
   query(t,kind,generation>0,ctrl.signal,item=>{
    if(!ctrl.signal.aborted)receive(item)
   }).then(()=>{if(!ctrl.signal.aborted)stage('done')}).catch(()=>{if(!ctrl.signal.aborted)stage('offline')})
  },keyword?850:80)
  return()=>{ctrl.abort();clearTimeout(timer)}
 },[t.id,generation,keyword,kind])
 useEffect(()=>{
  if(phase!=='offline')return
  let disposed=false
  async function reconnect(){
   if(document.hidden||disposed)return
   try{
    const r=await fetch(address+'/health',{signal:AbortSignal.timeout(2500)})
    if((await r.json()).service==='waygo'&&!disposed)refresh(g=>g+1)
   }catch{}
  }
  const timer=setInterval(reconnect,15000)
  window.addEventListener('online',reconnect)
  document.addEventListener('visibilitychange',reconnect)
  return ()=>{disposed=true;clearInterval(timer);window.removeEventListener('online',reconnect);document.removeEventListener('visibilitychange',reconnect)}
 },[phase])
 // A saved profile only invalidates its own provider, including other tabs.
 const lastCheck=useRef(Date.now())
 const latest=useRef()
 latest.current=state
 useEffect(()=>{
  const ctrl=new AbortController()
  async function resume(){
   if(document.hidden||verification.current)return
   const since=lastCheck.current
   const blocked=Object.values(latest.current).filter(r=>accountAction(r.status)||r.status?.startsWith('正在登录'))
   if(!blocked.length)return
   try{
    const health=await (await fetch(address+'/health',{signal:AbortSignal.timeout(2200)})).json()
    if(ctrl.signal.aborted||verification.current||health.revision<=lastCheck.current)return
    lastCheck.current=health.revision
    await Promise.all(blocked.map(r=>query(t,kind,false,ctrl.signal,item=>{
     if(!ctrl.signal.aborted&&!item.preview&&!item.partial&&latest.current[r.name]===r)receive(item)
    },undefined,r.name,since)))
   }catch{}
  }
  window.addEventListener('focus',resume)
  const timer=setInterval(resume,7500)
  return ()=>{ctrl.abort();clearInterval(timer);window.removeEventListener('focus',resume)}
 },[t.id,kind,generation,keyword])
 const direct=useOfficial(t,kind,generation,patch)
 if(tab&&tab!==kind)return null
 const ready=Object.values(state).filter(p=>!p.partial)
 const gates=ready.filter(r=>!r.rows.length&&accountAction(r.status)&&r.name!==verifying)
 const combined=Object.values(state).flatMap(p=>p.rows.map(q=>({...q,name:q.seller||p.name,kind,url:cleanURL(q.url||p.url),at:p.at})))
 const filter=combined.some(q=>canonical(q.name)===seller)?seller:''
 const items=filter?combined.filter(q=>canonical(q.name)===filter):combined
 const normalize=q=>rates[q.currency]?q.price/rates[q.currency]:Infinity
 if(kind!==4)items.sort((a,b)=>a.basis.localeCompare(b.basis)||normalize(a)-normalize(b))
 const pending=phase==='loading',offline=phase==='offline'
 const fares=ready.filter(r=>!['FlightConnections','12Go'].includes(r.name))
 const history=kind===1?Object.values(t.market?.[1]||{}).flat()
  .filter(q=>!q.directSource&&q.at>Date.now()-86400000).sort((a,b)=>normalize(a)-normalize(b)):[]
 const hotelSellers=new Set(combined.map(q=>q.name).filter(n=>n!=='Google 酒店'))
 const lastHotels=kind===2&&!hotelSellers.size?Object.values(t.market?.[2]||{}).flat().filter(q=>q.seller&&(q.currency!=='CNY'||q.price>=10)&&q.at>Date.now()-86400000):[]
 const data=state.FlightConnections
 const refs=kind===1?(state['12Go']?.refs?.length?state['12Go'].refs.map(q=>({...q,at:state['12Go'].at})):(t.airRefs||[]).filter(q=>q.at>Date.now()-86400000)):[]
 const last=Math.max(...ready.map(q=>q.at))
 const note=kind===1?(t.fromCode||iata(t.from)||t.from)+' ⇄ '+(t.toCode||iata(t.to)||t.to):kind===2?days(t)-1+' 晚 · '+t.rooms+' 间房':t.to
 const round=items.filter(q=>!q.direction).length
 const singles=items.length-round
 const flightSummary=[
  round&&round+' 条往返报价',singles&&singles+' 条单程报价',
  direct.rows.length&&direct.rows.length+' 条直查单程价',refs.length&&refs.length+' 条时刻表参考价'
 ].filter(Boolean).join(' · ')
 const count=kind===1?fares.length:ready.length
 const sourceCount=kind===1?sources.filter(s=>!['FlightConnections','12Go'].includes(s.name)).length:sources.length
 const activity=[
  (kind===1?'综合平台 · ':'')+(pending?'查询中 '+count+' / '+sourceCount:'已查询 '+count)+' 家',
  kind===2&&hotelSellers.size+' 个已识别卖家',
  kind===1?flightSummary||(history.length?'上次查到 '+history.length+' 条':pending?'等待票价':'暂无全员报价'):items.length+' 条结果',
  last>0&&clock(last)
 ].filter(Boolean).join(' · ')
 function select(q){
  if(kind===4){
   if(t.stops.flat().some(s=>s.name===q.title))return notify('该地点已在行程中')
   const day=t.stops.reduce((best,v,i)=>v.length<t.stops[best].length?i:best,0)
   const stops=t.stops.map((s,i)=>day===i?[...s,{name:q.title,lat:q.lat,lng:q.lng,url:q.url,source:q.name,category:q.category}]:s)
   patch({stops,edited:true});return notify('已加入第 '+(day+1)+' 天')
  }
  edit({kind,reference:q.reference,from:q.from,to:q.to,number:q.number,direction:q.direction,childPrices:q.childPrices,date:q.date||t.start,name:q.name,url:q.url,title:q.title,price:q.price,unit:kind===3&&ages(t).length&&/儿童票$/.test(q.title)?"child":q.unit,currency:q.currency,selected:true,sourceAt:q.at,memo:[q.basis,q.note].filter(Boolean).join(' · ')})
 }
 return <section className="box live" id={"market-"+kind}>
  <div className="row between wrapline">
   <h3>{kind===4?'目的地灵感':categories[kind]} <span>{note}</span></h3>
   <button className="link" onClick={()=>refresh(g=>g+1)} disabled={pending||!!verifying}><RefreshCw size={15}/>{kind===4?'更新':'重新查价'}</button>
  </div>
  {kind===3&&<input className="ticketInput" maxLength={70} aria-label="搜索景点" placeholder="搜索具体景点，留空查看当地热门体验" value={keyword} onChange={e=>patch({keyword:e.target.value})}/>}
  <div className="activity row" aria-live="polite">
   {pending?<LoaderCircle className="rotate" size={16}/>:<Globe size={16}/>}
   {offline?'本机查价服务未连接，恢复后将自动重试':activity}
  </div>
  {kind<=2&&<Supply {...{t,kind,sources,state,pending,offline,fmt,rates,filter,verify,verifying}} items={combined} choose={n=>{pickSeller(n);expand(false)}}/>}
  {kind<=2&&!offline&&<p className="liveNote">原站核对与查价共用该平台的本机资料。{gates.length>0&&'点「去验证」或「去登录」打开对应原站，登录状态保留在本机。'}{verifying&&<b role="status"> {verifying} · {state[verifying]?.status}</b>}</p>}
  {kind===1&&<Official {...{t,direct,select,notify,fmt}}/>}
  {kind===2&&pending&&<p className="liveNote">列表价先显示，商家明细陆续补充。点有报价的平台可筛选，待验证时可直接打开原站。</p>}
  {kind===1&&pending&&!items.length&&<p className="liveNote">正在核对机场、日期及人数。有对应班号的报价将显示在航班旁。</p>}
  {items.length>0&&kind<4&&<p className="liveNote">{kind===2?'同名酒店按商家列价。经谷歌酒店展示的报价可能与原站不同，请核对房型、税费和取消政策。':kind===3?'活动起价可能不含选定日期或儿童票，选择后请核对票种。':items.some(q=>q.direction)?'以下为单程票价，去程和返程需分开购买。':'按往返展示价排序。时刻为去程当地时间，请核对返程搭配、乘客及行李费用。'}{ages(t).length?'部分平台需另行确认儿童年龄和费用。':''}</p>}
  {kind===2&&lastHotels.length>0&&!items.length&&<div className="airOptions">
   <strong>上次查到的商家报价 · 尚未复核</strong>
   <HotelOffers history items={lastHotels} {...{t,fmt,rates,expanded,expand}}/>
  </div>}
  {kind===2&&items.length>0&&<HotelOffers key={filter} {...{items,t,select,fmt,rates,expanded,expand}}/>}
  {kind!==2&&(expanded?items:items.slice(0,4)).map((q,i)=><div className="liveItem" key={q.name+q.title+i}>
   <div className="product"><div className="quoteFrom">{kind===4?'内容来源':'报价来源'} · <Chinese text={q.name}/></div><a target="_blank" rel="noreferrer" href={q.url}><Chinese text={kind===1?flightTitle(q.title):q.title} hint={kind===1?'航班':kind===3?'景点活动':'攻略'}/> <ArrowUpRight size={13}/></a>
   <small>{q.direction&&q.date+" · "}{clock(q.at)}{q.currency&&' · '+q.price.toLocaleString('zh-CN')+' '+q.currency}</small></div>
   {kind!==4&&<div className="price"><strong>{rates[q.currency]?fmt(normalize(q)):q.price+' '+q.currency}</strong><small>{q.basis}</small>{kind===1&&q.unit==='all'&&ages(t).length>0&&<small>平台未拆分成人、儿童单价</small>}</div>}
   {kind===4&&!hasPos(q)?<a className="chip" target="_blank" rel="noreferrer" href={q.url}>阅读</a>:<button className="chip" onClick={()=>select(q)}>{kind===4?'加入路线':'选用'}</button>}
  </div>)}
  {kind!==2&&items.length>4&&<button className="expand" onClick={()=>expand(!expanded)}>{expanded?'收起':'查看全部 '+items.length+' 条'} <ChevronDown size={15}/></button>}
  {kind===1&&<>
   {!pending&&!items.length&&!offline&&<p className="liveNote">{refs.length?'暂未确认全员往返价。可选用下方参考价估算行程费用。':'暂未确认全员往返价，可在平台状态中打开原站核价。'}</p>}
   {!items.length&&history.length>0&&<div className="airOptions">
    <strong>上次查到的报价 · 仅供参考</strong>
    <p className="liveNote">{pending?'正在重新查询，':'本次暂未复核，'}以下价格不计入预算。</p>
    {history.slice(0,6).map((row,i)=><section key={i}><b>{row.price.toLocaleString('zh-CN')} {row.currency}</b> · {row.basis} · <Chinese text={flightTitle(row.title)}/><p><a href={cleanURL(row.url)} target="_blank" rel="noreferrer"><Chinese text={row.name}/> ↗</a> · {new Date(row.at).toLocaleString('zh-CN')}</p></section>)}
   </div>}
   <FlightRoutes select={select} adopt={adopt} t={t} refs={refs} items={[...combined,...direct.rows]} rates={rates} fmt={fmt} routes={data?.routes?.length?data.routes:t.flightRoutes}/>
   {t.routeAt&&<small>航线资料读取于 {new Date(t.routeAt).toLocaleString('zh-CN')}</small>}
  </>}
  {kind!==1&&!pending&&!items.length&&!offline&&<p className="liveNote">暂未获得符合条件的{kind===4?'内容':'报价'}。可查看各平台状态，或稍后重试。</p>}
  {offline&&<p className="liveNote">请在运行查价服务的 Mac 上允许浏览器访问本地网络，或<a className="link" href={address+'/'} target="_blank" rel="noreferrer">打开本机版</a>重新搜索。行程保存在各自的浏览器站点中。</p>}
  {gates.length>0&&<a className="platformLogin" href={accountsURL} target="_blank" rel="noreferrer">平台登录中心 · {gates.length} 家待处理 ↗</a>}
  <details open={offline||(!pending&&!items.length)||!!verifying||(kind===2&&!pending&&!hotelSellers.size)}><summary>平台状态与原站链接</summary>
   {[1,2].includes(kind)&&!offline&&<p className="liveNote">「原站核对」会使用并保留该平台的本机资料。请核对日期和人数，仅在原站要求时验证。读到匹配的报价或满 4 分钟后自动关闭。{verifying&&<button className="link" onClick={()=>{verification.current?.abort();set(prev=>({...prev,[verifying]:{...prev[verifying],status:'已停止回读'}}))}}>停止回读</button>}</p>}
   {sources.map(p=><div key={p.name} className="sourceLine">
    <a target="_blank" rel="noreferrer" href={p.url} onClick={()=>window.postMessage({type:'waygo-source',trip:t.id,link:p},location.origin)}><Chinese text={p.name}/> <ArrowUpRight size={13}/></a>
    <span className="status">{state[p.name]?.reused&&'已复用本机资料 · '}{kind===2&&combined.some(q=>q.seller&&canonical(q.seller)===p.name)&&'有转引报价 · 原站'}{state[p.name]?.status||(pending?'查询中':'未连接')}{state[p.name]?.rows.length>0?' '+state[p.name].rows.length+' 条':''}</span>
    {[1,2].includes(kind)&&!['FlightConnections','12Go'].includes(p.name)&&!offline&&state[p.name]&&!state[p.name].rows.length&&<button disabled={!!verifying} onClick={()=>verify(p.name)}>{verifying===p.name?'回读中':accountAction(state[p.name].status)||'原站核对'}</button>}
   </div>)}
   {extension&&kind<4&&<button className="link" disabled={searching} onClick={()=>batch(kind)}>用扩展在已登录的浏览器中查询</button>}
  </details>
 </section>
}
export default function LiveResults(props){
 // Keep lookups alive when switching tabs so late route and price results reach the report.
 const kinds=[1,2,3,4]
 return kinds.map(k=><LiveGroup key={k} kind={k} {...props}/>)
}
