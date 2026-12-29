import React from 'react'
import {airportLabel,pairs,routeURL} from './airports'
import {flights} from './search'

function Leg({label,leg,a,b}){
 const summary=leg?.options.map(({minutes,via})=>(via?'经'+via:'直飞')+' '+Math.floor(minutes/60)+'时'+String(minutes%60).padStart(2,'0')+'分')
 return <p><a href={routeURL(a,b)} target="_blank" rel="noreferrer">{label} ↗</a>　{summary?.join(' · ')||'查看航线图和中转城市'}</p>
}
export default function FlightRoutes({t,routes,report=false}){
 const options=pairs(t)
 if(!options.length)return <p className="liveNote">未识别机场。点「修改搜索」，将出发地和目的地改为机场三字码后重查。</p>
 return <div className="airOptions">
  <strong>往返航线参考</strong>
  <p className="liveNote">FlightConnections · 仅列部分航线，飞行时长不含转机等待。请在原站确认当日班次、联程行李和票价。</p>
  {options.map(([a,b])=>{
   const match=routes?.find(r=>r.a===a&&r.b===b)
   return <section key={a+b}>
    <div className="row between wrapline"><b>{airportLabel(a)} ⇄ {airportLabel(b)}</b>
     <a href={flights(t,a,b)} target="_blank" rel="noreferrer">查这组机场 ↗</a></div>
    <Leg label="去程" leg={match?.out} a={a} b={b}/>
    <Leg label="返程" leg={match?.back} a={b} b={a}/>
   </section>
  })}
  {!report&&<small>原站如未填入城市，请使用上方机场三字码。</small>}
 </div>
}
