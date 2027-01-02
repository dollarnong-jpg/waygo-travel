import {fareText} from './familyFare'
import {cleanURL} from './core'
import React,{useState} from 'react'
import {Plane,BedDouble,Ticket,ChevronRight} from 'lucide-react'
import {travelers} from './search'
import {platformCN} from './language'
import './costs.css'
const icons=[null,Plane,BedDouble,Ticket]
function Extra({name,value,patch}){
 const [amount,set]=useState(value??'')
 return <label>{name}<input type="number" inputMode="decimal" min="0" max="100000000" step="0.01" value={amount} placeholder="待填写" onChange={e=>{
  const raw=e.target.value
  set(raw)
  if(!e.target.validity.valid)return
  patch(t=>({costs:{...t.costs,[name]:raw===''?null:Number(raw)}}))
 }}/></label>
}
export function LegDetails({flight,t,fmt,report=false}){
 if(!flight.legs.some(leg=>leg.quotes.length))return null
 return <div className="tripLegs">{flight.legs.map(leg=>
  <div key={leg.direction}>
   <div className="row between wrapline">
    <strong className="legLabel"><Plane size={14} className={leg.direction==='返程'?'inbound':''}/>{leg.direction} · {leg.direction==='返程'?t.end:leg.direction==='往返'?t.start+' 至 '+t.end:t.start}</strong>
    <strong>{leg.value==null?'待补价':fmt(leg.value)}</strong>
   </div>
   {leg.quotes.map((q,i)=><div key={i}>
    <small>{q.reference?'时刻表暂估 · 非指定日期':leg.automatic?'自动匹配':q.booked?'已预约':'已选'} · {q.name==='12Go'?'12Go':platformCN(q.name)} {q.number||q.title}
     {q.taxAdded!=null?' · 同班税费暂估 '+fmt(q.taxAdded)+' / 成人':''}</small>
    {q.unit==='adult'&&<small className="passengers">{fareText(q,t,fmt).split(' · ').map((part,i)=><span key={i} className="farePart">{part}</span>)}</small>}
    {q.unit==='child'&&<small>儿童 {fmt(q.price)} × {t.childAges.length}</small>}
    {leg.automatic&&report&&cleanURL(q.url)&&<a href={cleanURL(q.url)}>原站核价 ↗</a>}
   </div>)}
   {leg.value==null&&<small>未匹配到当日全员票价。已知航段计入部分费用，往返总价待确认。</small>}
  </div>)}</div>
}
export default function CostBar({t,costs,fmt,mode,patch,report=false,adopt}){
 const {amount,lines,extra,estimated,missing}=costs
 const flight=lines[0]
 const childNote=flight.childEstimate?'未单列的儿童票已按同程成人价暂估。':''
 const automatic=lines.some(q=>q.automatic)
 const hotelNote=lines[1].stay?.estimate?'酒店暂按每间每晚估算。':''
 const breakdown=q=>q.stay?(q.stay.nightly?'每间每晚 ':'每间每晚均价 ')+fmt(q.stay.perNight)+' × '+q.stay.rooms+'间\u00a0×\u00a0'+q.stay.nights+'晚':''
 const money=v=>v==null?'待确认':fmt(v)
 const title=(estimated?'行程预估总费用':'行程总费用')+(missing.length&&amount!=null?' · 部分':'')
 const label=q=>q.kind===1?'往返机票':q.name
 const notes=childNote+hotelNote+(automatic?'自动匹配采用近 30 分钟的报价，价格可能变化。':'')
 const legs=<LegDetails {...{flight,t,fmt,report}}/>
 if(report)return <section><h3>{title} · {money(amount)}</h3>
  {[...lines,...extra].map(q=><React.Fragment key={q.name}><p>{label(q)}　{money(q.value)} {q.estimate?'（估算）':''}　{breakdown(q)} {q.note}</p>{q.kind===1&&legs}</React.Fragment>)}
  {notes&&<p>{notes}</p>}
  {missing.length>0&&<p>未计入 · {missing.join('、')}</p>}</section>
 return <section className="costBar" aria-label="行程费用总览">
  <div className="costMain">
   <div className="costTotal"><span>{title}</span><b>{money(amount)}</b>
    <small>{travelers(t)} 人合计{amount!=null?' · 人均 '+fmt(amount/travelers(t)):''}</small></div>
   {lines.map(q=>{const Icon=icons[q.kind];return <button type="button" key={q.kind} title={q.title} onClick={()=>mode(q.kind)}><span><Icon size={15}/>{label(q)}<ChevronRight size={13}/></span><b>{money(q.value)}</b><small>{q.estimate?'估算 · ':''}{q.note==='待确认'?'查看报价':q.note.split(' · ').map(platformCN).join(' · ')}</small>{breakdown(q)&&<small className="costFormula">{breakdown(q)}</small>}</button>})}
  </div>
  {legs}
  {flight.automatic&&<div className="autoFare row between wrapline">
   <small>{flight.legs.length===2?'两程分购，自动匹配的航班尚未选定。':'自动匹配的往返票尚未选定。'}</small>
   <button className="link" onClick={()=>adopt(flight.auto)}>选用{flight.auto.length===1&&flight.auto[0].direction||'往返'}报价 ›</button>
  </div>}
  <details><summary>{extra.map(q=>q.name+' '+money(q.value)).join('　')}　<b>编辑费用</b></summary>
   <div className="costExtra">{extra.map(q=><Extra key={q.name} {...q} patch={patch}/>)}</div>
   <small>填写全程所有人的总额，单位为人民币元。留空表示待确认，免费请填 0。</small>
  </details>
  {(estimated||missing.length>0)&&<small>{notes}{missing.length>0?'未计入 · '+missing.join('、'):''}</small>}
 </section>
}
