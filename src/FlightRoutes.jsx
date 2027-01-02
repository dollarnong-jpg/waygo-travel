import {matchFares,referenceOffer} from './airPrice'
import {cleanURL} from './core'
import Chinese from './Chinese'
import React from 'react'
import {airportLabel,pairs,routeURL,routeOptions} from './airports'
import {flights,travelers} from './search'

function Quote({q,fmt,rates,t,select}){
 const ref=!!q.scope
 const selected=select&&t.offers.some(o=>o.selected&&o.kind===1&&o.number===q.number&&o.name===q.name&&o.date===q.date&&o.direction===q.direction&&o.original===q.price&&o.currency===q.currency)
 const unit=rates?.[q.currency]&&q.price/rates[q.currency]
 const amount=q.price.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+q.currency
 return <><a className="legQuote" href={cleanURL(q.url)} target="_blank" rel="noreferrer">
  <strong>{amount}{rates?.[q.currency]&&q.currency!=='CNY'&&fmt?' ≈ '+fmt(q.price/rates[q.currency]):''}</strong>
  <span>{q.name==='12Go'?'12Go':<Chinese text={q.name}/>} ↗ · {q.basis}</span>
  {q.scope&&<small>{q.depart} → {q.arrive} · 非指定日期</small>}
 </a>
 {select&&<div className="refAction">
  {ref&&unit>0&&<span>{travelers(t)} 人暂估 {fmt(unit*travelers(t))}</span>}
  <button className="chip" disabled={selected} onClick={()=>select(ref?referenceOffer(q):q)}>{selected?'已选用':'选用'+(ref?q.direction:'')}</button>
 </div>}</>
}
function Leg({label,leg,a,b,items,refs,fmt,rates,t,select}){
 const options=routeOptions(leg?.options)
 const s=leg?.schedule
 return <div className="schedule">
  <div className="legSummary">
   <a href={routeURL(a,b)} target="_blank" rel="noreferrer">{label} {s?.iso?.slice(5)} ↗</a>
   {s?.checked&&!s.matched?'当天日历未列出直飞班次':options.length?
    <div className="legOptions">{options.map(({name,cn,duration},i)=>
     <span className="legOption" key={name+i}>
      {name?<span>经<Chinese text={name} cn={cn} hint="中转城市"/></span>:'直飞'} <span>{duration}</span>
     </span>)}</div>:'查看航线图和中转城市'}
  </div>
  {s?.services.length>0&&<>
   {!s.matched&&<small>{s.month} 航班参考，未确认所选日期</small>}
   {s.services.map((f,i)=>{
    const quotes=matchFares(f,leg,label,a,b,items,refs)
    const lookup='https://www.google.com/search?q='+encodeURIComponent([a,b,f.number,label==='去程'?t.start:t.end,'单程机票价格'].join(' '))
    return <div className="legRow" key={i}><div><b>{f.number}</b>　{f.depart} → {f.arrive}<div><Chinese text={f.company}/></div></div>
    {quotes.length?<div>{quotes.map((q,j)=><Quote key={j} {...{q,rates,fmt,t,select}}/>)}</div>:<div><small>暂无同班报价</small><br/><a href={lookup} target="_blank" rel="noreferrer">按班号查价 ↗</a></div>}</div>
   })}
  </>}
  {!s?.matched&&s?.nearby.length>0&&<p>同月可核对的直飞日期　{s.nearby.join('、')} 日</p>}
 </div>
}
export default function FlightRoutes({t,routes,select,adopt,report=false,items=Object.values(t.market?.[1]||{}).flat(),refs=t.airRefs||[],fmt,rates}){
 refs=refs.filter(q=>q.at>Date.now()-86400000&&q.date===(q.direction==='去程'?t.start:t.end))
 if(report)items=items.filter(q=>q.at>Date.now()-86400000).map(q=>({...q,basis:'上次查询 · '+q.basis}))
 const props={items,refs,rates,fmt,t,select}
 const value=q=>rates?.[q.currency]?q.price/rates[q.currency]:Infinity
 const options=pairs(t)
 if(!options.length)return <p className="liveNote">暂未匹配到不同的出发和到达机场。点「修改搜索」，在城市下方单独选择机场，酒店与景点仍按原城市查询。</p>
 const groups=['去程','返程'].map(label=>{
    const list=refs.filter(q=>q.direction===label).sort((x,y)=>value(x)-value(y)||(x.currency===y.currency?x.price-y.price:0))
    if(!list.length)return []
    const preferred=list.findIndex(ref=>routes?.some(r=>{
     const leg=label==='去程'?r.out:r.back
     return leg?.schedule?.services.some(f=>matchFares(f,leg,label,leg.a,leg.b,[],[ref]).length)
    }))
    if(preferred>0)list.unshift(...list.splice(preferred,1))
    return list
   })
 const pair=groups.map(list=>list[0])
 const canPair=adopt&&pair.every(q=>q&&Number.isFinite(value(q)))&&pair[0].from===pair[1].to&&pair[0].to===pair[1].from&&!t.offers.some(o=>o.kind===1&&o.selected)
 return <div className="airOptions">
  <strong>航班与票价</strong>
  {refs.length>0&&<>
   <div className="routePrices">{groups.map(list=>{
    if(!list.length)return null
    const label=list[0].direction
    const q=list[0]
    return <div key={label}><b>{label} · {q.from} → {q.to}</b>
    <div>{q.number.replaceAll('-',' → ')}</div><Quote {...{q,fmt,rates,t,select}}/>
    {list.length>1&&<details><summary>其他 {list.length-1} 条参考价</summary>{list.slice(1).map(other=><div key={other.number}>{other.number}<Quote q={other} fmt={fmt} rates={rates} t={t} select={select}/></div>)}</details>}</div>
   })}</div>
   {canPair&&<div className="row between wrapline refPair">
    <b>{pair.map(q=>q.number).join(' ＋ ')} · {travelers(t)} 人往返暂估 {fmt((value(pair[0])+value(pair[1]))*travelers(t))}</b>
    <button className="primary small" onClick={()=>adopt(pair.map(q=>({...referenceOffer(q),price:value(q),rate:rates[q.currency],original:q.price})))}>选用这组往返</button>
   </div>}
   {select&&<small>按成人单价估算，儿童未单列时暂按成人价。选用后计入预算，出行日期、余位和税费待核。</small>}
   <small>12Go 航线时刻表 · {new Date(refs[0].at).toLocaleString('zh-CN')} 读取。平台可能只列部分航段。班期、转机、行李和机场须在预订页核对。</small>
  </>}
  <p className="liveNote"><Chinese text="FlightConnections"/> · 仅列部分航线，飞行时长不含转机等待。请在原站确认当日班次、联程行李和票价。</p>
  {options.map(([a,b])=>{
   const match=routes?.find(r=>r.a===a&&r.b===b)
   return <section key={a+b}>
    <div className="row between wrapline"><b>{airportLabel(a)} ⇄ {airportLabel(b)}</b>
     <a href={flights(t,a,b)} target="_blank" rel="noreferrer">查这组机场 ↗</a></div>
    <Leg {...props} label="去程" leg={match?.out} a={a} b={b}/>
    <Leg {...props} label="返程" leg={match?.back} a={b} b={a}/>
    {(match?.out?.schedule?.checked&&!match.out.schedule.matched||match?.back?.schedule?.checked&&!match.back.schedule.matched)&&<small>建议同时查中转航班。未列出直飞班次不代表已售罄。</small>}
   </section>
  })}
  {!report&&<small>原站如未填入城市，请使用上方机场三字码。</small>}
 </div>
}
