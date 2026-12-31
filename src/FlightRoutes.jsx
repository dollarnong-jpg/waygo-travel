import Chinese from './Chinese'
import React from 'react'
import {airportLabel,pairs,routeURL} from './airports'
import {flights} from './search'

function Leg({label,leg,a,b}){
 const summary=leg?.options.map(({minutes,via})=>(via?'经'+via:'直飞')+' '+Math.floor(minutes/60)+'时'+String(minutes%60).padStart(2,'0')+'分')
 const s=leg?.schedule
 return <div className="schedule">
  <p><a href={routeURL(a,b)} target="_blank" rel="noreferrer">{label} {s?.iso.slice(5)} ↗</a>　{s?.checked&&!s.matched?'当天日历未列出直飞班次':<Chinese text={summary?.join(' · ')||'查看航线图和中转城市'}/>}</p>
  {s?.services.length>0&&<>
   {!s.matched&&<small>{s.month} 航班参考，未确认所选日期</small>}
   {s.services.map((f,i)=><p key={i}><Chinese text={f.company}/> · {f.number}　{f.depart} → {f.arrive}（当地时间）</p>)}
  </>}
  {!s?.matched&&s?.nearby.length>0&&<p>同月可核对的直飞日期　{s.nearby.join('、')} 日</p>}
 </div>
}
export default function FlightRoutes({t,routes,report=false}){
 const options=pairs(t)
 if(!options.length)return <p className="liveNote">暂未匹配到不同的出发和到达机场。点「修改搜索」，在城市下方单独选择机场，酒店与景点仍按原城市查询。</p>
 return <div className="airOptions">
  <strong>往返航线参考</strong>
  <p className="liveNote"><Chinese text="FlightConnections"/> · 仅列部分航线，飞行时长不含转机等待。请在原站确认当日班次、联程行李和票价。</p>
  {options.map(([a,b])=>{
   const match=routes?.find(r=>r.a===a&&r.b===b)
   return <section key={a+b}>
    <div className="row between wrapline"><b>{airportLabel(a)} ⇄ {airportLabel(b)}</b>
     <a href={flights(t,a,b)} target="_blank" rel="noreferrer">查这组机场 ↗</a></div>
    <Leg label="去程" leg={match?.out} a={a} b={b}/>
    <Leg label="返程" leg={match?.back} a={b} b={a}/>
    {(match?.out?.schedule?.checked&&!match.out.schedule.matched||match?.back?.schedule?.checked&&!match.back.schedule.matched)&&<small>建议同时查中转航班。未列出直飞班次不代表已售罄。</small>}
   </section>
  })}
  {!report&&<small>原站如未填入城市，请使用上方机场三字码。</small>}
 </div>
}
