import React,{useEffect,useState} from 'react'
import {RefreshCw,ArrowUpRight,Tag,MapPin} from 'lucide-react'
import {query} from './LiveResults'
import {cleanURL} from './core'
import {platformCN} from './language'
import Chinese from './Chinese'
import './deals.css'

// Public listing snapshots only, with a short expiry for browsers without the Mac service.
const captured=Date.parse('2026-12-31T18:00:00+08:00')
const picks=[
 {name:'携程旅行',title:'大阪和东京 7 日 6 晚小团',place:'上海出发',tag:'拼小团',subtitle:'包车游览，可选商圈酒店，含新干线体验。',price:7943,currency:'CNY',discount:'已减 ¥540',url:'https://vacations.ctrip.com/tour/detail/p46253022s2'},
 {name:'去哪儿网',title:'曼谷大皇宫与水上市场一日游',place:'曼谷出发',tag:'当地游',subtitle:'中文导游带队，游览丹嫩水上市场和美功等地。',price:290,currency:'CNY',url:'https://touch.piao.qunar.com/touch/product/spu/onedaytour.htm?spuId=4359377'},
 {name:'Headout',title:'曼谷大皇宫、郑王庙与卧佛寺徒步导览',place:'曼谷出发',tag:'当地游',subtitle:'步行游览三处地标，约 4 至 6.5 小时。',price:463.09,currency:'HKD',discount:'原价 648.32 HKD',url:'https://www.headout.com/the-grand-palace/bangkok-city-highlights-grand-palace-wat-arun-and-wat-pho-guided-walking-tour-e-34095/'}
].map(q=>({...q,at:captured}))
function spread(groups){
 const rows=[]
 for(let i=0;i<Math.max(0,...groups.map(a=>a.length));i++)for(const group of groups)if(group[i])rows.push(group[i])
 return rows
}
export default function Deals({v}){
 const [rev,retry]=useState(0),[data,set]=useState({}),[phase,stage]=useState('loading'),[filter,pick]=useState(''),[count,more]=useState(6)
 const from=v.from.trim(),to=v.to.trim()
 useEffect(()=>{
  set({});stage('loading');pick('');more(6)
  if(!from||!to){stage('empty');return}
  const ctrl=new AbortController()
  const timer=setTimeout(()=>{
   // Package lists use only the city pair. Leave family details on the search form.
   query({from,to,start:v.start,end:v.end,people:1,rooms:1},5,rev>0,ctrl.signal,r=>{
    if(!ctrl.signal.aborted&&r.kind===5)set(prev=>({...prev,[r.name]:r}))
   }).then(()=>{if(!ctrl.signal.aborted)stage('done')}).catch(()=>{if(!ctrl.signal.aborted)stage('offline')})
  },650)
  return()=>{clearTimeout(timer);ctrl.abort()}
 },[from,to,rev])
 const results=Object.values(data)
 const groups=results.map(r=>r.rows.filter(q=>q.price>0&&cleanURL(q.url||r.url)).map(q=>({...q,at:r.at,name:r.name,url:cleanURL(q.url||r.url)})))
 const live=spread(groups.sort((a,b)=>Number(b[0]?.name==='携程旅行')-Number(a[0]?.name==='携程旅行'))),fallback=!live.length
 const list=fallback&&Date.now()>=captured&&Date.now()-captured<7*86400000?picks:live
 const choices=[...new Set(list.map(q=>q.name))]
 const chosen=choices.includes(filter)?filter:''
 const rows=chosen?list.filter(q=>q.name===chosen):list
 const pending=phase==='loading'
 return <section className="wrap deals">
  <div className="row between sectionTitle"><h2>旅行套餐</h2><button className="link" disabled={pending} onClick={()=>retry(n=>n+1)}><RefreshCw size={15} className={pending?'rotate':''}/>{pending?'正在查找':'更新套餐'}</button></div>
  <p role="status">{from&&to?from+' → '+to:'请选择出发地和目的地'}　{phase==='offline'?'本机服务未连接':pending?'正在查询各平台':live.length?choices.length+' 家平台 · '+live.length+' 款套餐':phase==='empty'?'':'暂无匹配套餐'}{fallback&&list.length>0?' · 以下为其他精选线路，来自公开页面快照':''}</p>
  {!!rows.length&&<>
   <div className="dealFilters">{['',...choices].map(n=><button key={n} className={chosen===n?'chosen':''} onClick={()=>{pick(n);more(6)}}>{n?<Chinese text={n} cn={platformCN(n)}/>:'全部平台'}</button>)}</div>
   <div className="dealGrid">{rows.slice(0,count).map((q,i)=><a key={q.name+q.title+i} href={q.url} target="_blank" rel="noreferrer">
    <div className="dealMeta"><span><MapPin size={14}/>{q.place}</span><span>{q.tag}</span></div>
    <h3><Chinese text={q.title} local={/[一-龥]/.test(q.title)} hint="旅行套餐"/></h3>
    {q.subtitle&&<p><Chinese text={q.subtitle} local={/[一-龥]/.test(q.subtitle)}/></p>}
    <div className="dealBottom">{q.discount&&<span className="dealDiscount"><Tag size={13}/>{q.discount}</span>}
     <div><b>{q.price.toLocaleString('zh-CN')}&nbsp;{q.currency}</b> 起</div>
     <div className="dealMeta"><Chinese text={q.name} cn={platformCN(q.name)}/><span>{new Date(q.at).toLocaleDateString('zh-CN')} <ArrowUpRight size={15}/></span></div>
    </div>
   </a>)}</div>
   <p>平台展示起价，未按本次日期和家庭人数核价。已减金额含在展示价内，具体团期、交通、儿童费及退改条件请点开套餐核对。</p>
   {list.length>6&&rows.length>6&&<button className="more" onClick={()=>more(count>=rows.length?6:count+6)}>{count>=rows.length?'收起套餐':'查看更多套餐'}</button>}
  </>}
  {results.length>0&&<details><summary>各平台查询结果</summary>{results.map(r=><a key={r.name} href={r.url} target="_blank" rel="noreferrer"><Chinese text={r.name} cn={platformCN(r.name)}/> <span>{r.rows.length?r.rows.length+' 款':r.status} ↗</span></a>)}</details>}
 </section>
}
