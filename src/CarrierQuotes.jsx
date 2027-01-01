import {familyFare,fareText} from './familyFare'
import React,{useEffect,useRef,useState} from 'react'
import {officialJobs,directHost,sourcesCN,airlines,officialSites} from './official'
import {party} from './search'
import {cleanURL} from './core'

export function useOfficial(t,kind,generation,patch){
 const jobs=kind===1?officialJobs(t):[]
 const [data,set]=useState({})
 const requests=useRef(new Map())
 useEffect(()=>()=>{
  requests.current.forEach(c=>c.abort())
  requests.current.clear()
 },[t.id,generation])
 useEffect(()=>{
  for(const j of jobs){
   if(requests.current.has(j.key))continue
   const ctrl=new AbortController()
   requests.current.set(j.key,ctrl)
   const put=result=>set(old=>({...old,[j.key]:result}))
   put({status:'查询中'})
   fetch(directHost+'/air',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({source:j.source,a:j.a,b:j.b,date:j.date,people:t.people,childAges:t.childAges||[],refresh:generation>0})})
    .then(r=>r.json()).then(result=>{
     if(ctrl.signal.aborted)return
     const rows=result.rows.map(q=>({...q,kind:1,name:sourcesCN[j.source],direction:j.dir,at:result.at,url:cleanURL(q.url||j.url)}))
     put({...result,rows})
     if(rows.length)patch(current=>({market:{...current.market,1:{...current.market?.[1],['直查-'+j.key]:rows}}}))
    }).catch(()=>{if(!ctrl.signal.aborted)put({status:'本机直查未连接'})})
  }
 },[t.id,generation,jobs.map(j=>j.key).join('|')])
 const list=jobs.map(j=>{
  const d=data[j.key],prior=t.market?.[1]?.['直查-'+j.key]||[]
  const rows=d?.rows?.length?d.rows:prior.filter(r=>r.at>Date.now()-86400000).map(q=>({...q,history:true,basis:'历史 · '+q.basis}))
  return {...j,status:d?.status||'查询中',rows}
 })
 return {list,rows:list.flatMap(s=>s.rows).filter(q=>!q.history)}
}
export default function Official({t,direct:{list,rows},select,notify,fmt}){
 const [open,show]=useState(false)
 if(!list.length)return null
 const bestByLeg=['去程','返程'].map(dir=>rows.filter(q=>q.direction===dir&&q.unit==='adult').sort((a,b)=>a.price-b.price)[0])
 const [out,back]=bestByLeg
 const paired=out&&back&&out.from===back.to&&out.to===back.from&&out.basis===back.basis
 const others=airlines(t).filter(s=>!['9C','GX'].includes(s))
 async function copy(){
  const numbers=[...new Set((t.flightRoutes||[]).flatMap(r=>[r.out,r.back].flatMap(l=>l?.schedule?.services?.map(f=>f.number)||[])))]
  const text=[t.from+' '+list[0].a+' ⇄ '+t.to+' '+list[0].b,t.start+' 至 '+t.end,party(t),numbers.join(' ')].join(' · ')
  try{await navigator.clipboard.writeText(text);notify('已复制航线、日期、人数和参考班号')}catch{prompt('复制查价信息',text)}
 }
 return <div className="official">
  <div className="row between wrapline"><strong>国内平台与航司直查 · {rows.length} 条</strong><button className="link" onClick={copy}>复制行程到客户端</button></div>
  {list.filter(j=>j.rows.length).map(j=><React.Fragment key={j.key}>
   {j.rows.slice(0,open?undefined:2).map(q=><div className="liveItem" key={q.number+q.depart}>
    <div className="product"><a href={q.url} target="_blank" rel="noreferrer">{q.name} ↗　{q.number}</a><small>{j.dir} {j.date.slice(5)} · {q.from} {q.depart} → {q.to} {q.nextDay?'次日 ':''}{q.arrive}</small><small>{new Date(q.at).toLocaleString('zh-CN')}{q.history?' · '+j.status:''}</small></div>
    <div className="price"><strong>{fmt(q.price)}</strong><small>{q.basis}</small></div>
    {!q.history&&<button className="chip" onClick={()=>select(q)}>选用</button>}
    {q.unit==='adult'&&<div className="partyPrice">
     {q.basePrice!=null&&<small>成人票面 {fmt(q.basePrice)} ＋ 税费 {fmt(q.adultTax)}</small>}
     <div>{fareText(q,t,fmt,true)}</div>
     <b>{j.dir} · {party(t)}　{familyFare(q,t,true).estimated?'暂估':'合计'} {fmt(familyFare(q,t,true).total)}</b>
     <small>{q.partyChecked?'已按出行人数查询':'按单成人展示价推算'}{familyFare(q,t,true).estimated?' · 未单列儿童价，暂按成人价计算':''}</small>
    </div>}
   </div>)}
  </React.Fragment>)}
  {list.some(j=>j.rows.length>2)&&<button className="expand" onClick={()=>show(!open)}>{open?'收起':'查看全部直查报价'}</button>}
  {paired&&<div className="pairPrice"><b>两程分购 · 全家往返暂估 {fmt(familyFare(out,t,true).total+familyFare(back,t,true).total)}</b><small>{out.number} ＋ {back.number} · {out.basis.replace('成人单程','')} · {party(t)}</small></div>}
  {rows.length>0&&<small>以订票页的儿童票、税费、余位及行李为准。选用后计入行程费用。</small>}
  <div className="airChecks">{list.filter(j=>!j.rows.length).map(j=><a key={j.key} href={j.source==='ume'?'https://www.umetrip.com/webStatic/about/download.html':j.url} target="_blank" rel="noreferrer">{sourcesCN[j.source]} {j.dir} ↗　{j.status}</a>)}</div>
  {others.length>0&&<small>需到官网查价　{others.map(s=><a key={s} href={officialSites[s][1]} target="_blank" rel="noreferrer">{officialSites[s][0]} ↗　</a>)}</small>}
 </div>
}
