import React,{useEffect,useState} from 'react'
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
async function query(t,kind,refresh,signal,receive){
 const r=await fetch(address+'/lookup',{method:'POST',signal,headers:{'Content-Type':'application/json'},
 body:JSON.stringify({...criteria(t),kind,keyword:kind===3?t.keyword:'',refresh})})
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
function LiveGroup({t,kind,tab,rates,fmt,edit,batch,extension,searching,patch,notify}){
 const sources=providers(t)[kind]
 const [generation,refresh]=useState(0),[state,set]=useState({}),[phase,stage]=useState('loading'),[expanded,expand]=useState(false)
 const keyword=kind===3?t.keyword||'':''
 useEffect(()=>{
  const ctrl=new AbortController()
  stage('loading');set({});expand(false)
  const timer=setTimeout(()=>{
   query(t,kind,generation>0,ctrl.signal,item=>{
    if(item.kind!==kind||!sources.some(s=>s.name===item.name)||ctrl.signal.aborted)return
    set(prev=>({...prev,[item.name]:item}))
    if(kind<4){
     const list=item.rows.filter(q=>q.price>0&&q.currency).map(q=>({...q,name:item.name,at:item.at,url:cleanURL(q.url||item.url),keyword}))
     patch(current=>({market:{...current.market,[kind]:{...current.market?.[kind],[item.name]:list.slice(0,30)}}}))
    }else if(item.rows.length&&!item.rows.some(hasPos)){
     patch(current=>({guides:{...current.guides,[item.name]:item.rows.slice(0,24).map(q=>({title:q.title,url:cleanURL(q.url||item.url),name:item.name}))}}))
    }
    if(kind===4&&item.rows.some(hasPos)){
     const points=item.rows.filter(hasPos).map(q=>({name:q.title,lat:q.lat,lng:q.lng,category:q.category,info:q.info,url:cleanURL(q.url),source:item.name}))
     patch(current=>{
      const discovered=combine({...current,wiki:[]},points)
      const existing=current.stops.flat().length
      const auto=!current.edited&&!current.routeVersion&&(!existing||discovered.length>existing&&existing<days(current)*current.pace)
      return {discovered,loading:false,...(auto?{stops:plan(discovered,days(current),current.pace)}:{})}
     })
    }
   }).then(()=>{if(!ctrl.signal.aborted)stage('done')}).catch(()=>{if(!ctrl.signal.aborted)stage('offline')})
  },keyword?850:80)
  return()=>{ctrl.abort();clearTimeout(timer)}
 },[t.id,generation,keyword,kind])
 if(tab&&tab!==kind)return null
 const ready=Object.values(state)
 const items=ready.flatMap(p=>p.rows.map(q=>({...q,name:p.name,kind,url:cleanURL(q.url||p.url),at:p.at})))
 const normalize=q=>rates[q.currency]?q.price/rates[q.currency]:Infinity
 if(kind!==4)items.sort((a,b)=>a.basis.localeCompare(b.basis)||normalize(a)-normalize(b))
 const pending=phase==='loading',offline=phase==='offline'
 const last=Math.max(...ready.map(q=>q.at))
 const note=kind===1?(iata(t.from)||t.from)+' ⇄ '+(iata(t.to)||t.to):kind===2?days(t)-1+' 晚 · '+t.rooms+' 间房':t.to
 function select(q){
  if(kind===4){
   if(t.stops.flat().some(s=>s.name===q.title))return notify('该地点已在行程中')
   const day=t.stops.reduce((best,v,i)=>v.length<t.stops[best].length?i:best,0)
   const stops=t.stops.map((s,i)=>day===i?[...s,{name:q.title,lat:q.lat,lng:q.lng,url:q.url,source:q.name,category:q.category}]:s)
   patch({stops,edited:true});return notify('已加入第 '+(day+1)+' 天')
  }
  if(!rates[q.currency])return notify('暂未取得该币种的汇率，请稍后重试')
  edit({kind,name:q.name,url:q.url,title:q.title,price:q.price,unit:kind===3&&ages(t).length&&/儿童票$/.test(q.title)?"child":q.unit,currency:q.currency,selected:true,sourceAt:q.at,memo:q.basis+' · '+q.note})
 }
 return <section className="box live">
  <div className="row between wrapline">
   <h3>{kind===4?'目的地灵感':categories[kind]} <span>{note}</span></h3>
   <button className="link" onClick={()=>refresh(g=>g+1)} disabled={pending}><RefreshCw size={15}/>{kind===4?'更新':'重新查价'}</button>
  </div>
  {kind===3&&<input className="ticketInput" maxLength={70} aria-label="搜索景点" placeholder="搜索具体景点，留空查看当地热门体验" value={keyword} onChange={e=>patch({keyword:e.target.value})}/>}
  <div className="activity row" aria-live="polite">
   {pending?<LoaderCircle className="rotate" size={16}/>:<Globe size={16}/>}
   {offline?'本机查询服务未连接':(pending?'查询中 '+ready.length+' / '+sources.length+' 家':'已查询 '+ready.length+' 家')+' · '+items.length+' 条结果'+(last>0?' · '+clock(last):'')}
  </div>
  {kind===1&&pending&&!items.length&&<p className="liveNote">正在核对往返日期、出发地和目的地。仅展示匹配的票价。</p>}
  {items.length>0&&kind<4&&<p className="liveNote">{kind===2?'每晚价和全程价分开排列，税费、加床及入住条件请核对。':kind===3?'活动起价可能不含选定日期或儿童票，选择后请核对票种。':'按平台展示口径分组，请核对乘客、行李和返程航班。'}{ages(t).length?'部分平台需另行确认儿童年龄和费用。':''}</p>}
  {(expanded?items:items.slice(0,4)).map((q,i)=><div className="liveItem" key={q.name+q.title+i}>
   <div className="product"><a target="_blank" rel="noreferrer" href={q.url}>{q.title} <ArrowUpRight size={13}/></a>
   <small>{q.name} · {clock(q.at)}{q.currency&&' · '+q.price.toLocaleString('zh-CN')+' '+q.currency}</small></div>
   {kind!==4&&<div className="price"><strong>{rates[q.currency]?fmt(normalize(q)):q.price+' '+q.currency}</strong><small>{q.basis}</small></div>}
   {kind===4&&!hasPos(q)?<a className="chip" target="_blank" rel="noreferrer" href={q.url}>阅读</a>:<button className="chip" onClick={()=>select(q)}>{kind===4?'加入路线':'选用'}</button>}
  </div>)}
  {items.length>4&&<button className="expand" onClick={()=>expand(!expanded)}>{expanded?'收起':'查看全部 '+items.length+' 条'} <ChevronDown size={15}/></button>}
  {!pending&&!items.length&&!offline&&<p className="liveNote">暂未获得符合条件的{kind===4?'内容':'报价'}。可查看各平台状态，或稍后重试。</p>}
  {offline&&<p className="liveNote">请在运行查价服务的 Mac 上允许浏览器访问本地网络，或<a className="link" href={address+'/'} target="_blank" rel="noreferrer">打开本机版</a>重新搜索。行程保存在各自的浏览器站点中。</p>}
  <details open={offline||(!pending&&!items.length)}><summary>平台状态与原站链接</summary>
   {sources.map(p=><div key={p.name} className="sourceLine">
    <a target="_blank" rel="noreferrer" href={p.url} onClick={()=>window.postMessage({type:'waygo-source',trip:t.id,link:p},location.origin)}>{p.name} <ArrowUpRight size={13}/></a>
    <span>{state[p.name]?.status||(pending?'查询中':'未连接')}{state[p.name]?.rows.length>0?' '+state[p.name].rows.length+' 条':''}</span>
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
