import {fareText} from './familyFare'
import React,{useEffect,useState} from 'react'
import {Plane,BedDouble,Ticket,ChevronRight} from 'lucide-react'
import {budget} from './budget'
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
export default function CostBar({t,rates,fmt,mode,patch,report=false}){
 const [now,tick]=useState(Date.now())
 useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),60000);return()=>clearInterval(timer)},[])
 const {amount,lines,extra,estimated,missing}=budget(t,rates,now)
 const automatic=lines.some(q=>q.automatic)
 const childNote=lines[0].estimate&&!lines[0].automatic?'儿童未单独报价时，按同航段成人单价暂估，已计入合计。可在已保存报价中逐名修改。':''
 const hotelNote=lines[1].stay?.estimate?'酒店计价单位待核对，暂按每间每晚估算。':''
 const breakdown=q=>q.stay?(q.stay.nightly?'每间每晚 ':'每间每晚均价 ')+fmt(q.stay.perNight)+' × '+q.stay.rooms+'间 × '+q.stay.nights+'晚':(q.details||[]).map(item=>(item.direction||'')+' '+fareText(item,t,fmt)).join('；')
 const money=v=>v==null?'待确认':fmt(v)
 const title=estimated?'行程预估总费用':'行程总费用'
 if(report)return <section><h3>{title} · {money(amount)}</h3>
  {[...lines,...extra].map(q=><p key={q.name}>{q.name}　{money(q.value)} {q.estimate?'（估算）':''}　{breakdown(q)} {q.note}</p>)}
  {(childNote||hotelNote)&&<p>{childNote}{hotelNote}</p>}
  {missing.length>0&&<p>未计入 · {missing.join('、')}</p>}</section>
 return <section className="costBar" aria-label="行程费用总览">
  <div className="costMain">
   <div className="costTotal"><span>{title}{missing.length>0&&amount!=null?' · 部分':''}</span><b>{money(amount)}</b>
    <small>{travelers(t)} 人合计{amount!=null?' · 人均 '+fmt(amount/travelers(t)):''}</small></div>
   {lines.map(q=>{const Icon=icons[q.kind];return <button type="button" key={q.kind} title={q.title} onClick={()=>mode(q.kind)}><span><Icon size={15}/>{q.name}<ChevronRight size={13}/></span><b>{money(q.value)}</b><small>{q.estimate?'估算 · ':''}{q.note==='待确认'?'查看报价':q.note.split(' · ').map(platformCN).join(' · ')}</small>{breakdown(q)&&<small className="costFormula">{breakdown(q)}</small>}</button>})}
  </div>
  <details><summary>{extra.map(q=>q.name+' '+money(q.value)).join('　')}　<b>编辑费用</b></summary>
   <div className="costExtra">{extra.map(q=><Extra key={q.name} {...q} patch={patch}/>)}</div>
   <small>填写全程所有人的总额，单位为人民币元。留空表示待确认，免费请填 0。</small>
  </details>
  {(estimated||missing.length>0)&&<small>{childNote}{hotelNote}{automatic?'未选机票或酒店时，按近 30 分钟符合条件的最低报价估算。已选项目优先。':''}{missing.length>0?'未计入 · '+missing.join('、'):''}</small>}
 </section>
}
