import StayMap from './StayMap'
import Chinese from './Chinese'
import React,{useState} from 'react'
import {days} from './core'

export default function HotelOffers({items,t,select,fmt,rates,expanded,expand,history=false}){
 const [shown,toggle]=useState(false)
 const [filter,choose]=useState('')
 const sell=q=>q.name==='Google 酒店'?'未标商家':q.name
 const names=[...new Set(items.map(sell))].sort((a,b)=>Number(a==='未标商家')-Number(b==='未标商家'))
 const active=names.includes(filter)?filter:''
 const groups=new Map()
 for(const q of items){
  if(active&&sell(q)!==active)continue
  const key=q.title.trim().toLowerCase()
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(q)
 }
 const cost=q=>rates[q.currency]?q.price/rates[q.currency]*(q.unit==='night'?(days(t)-1)*t.rooms:1):Infinity
 const hotels=[...groups.values()].map(arr=>arr.sort((a,b)=>cost(a)-cost(b)))
  .sort((a,b)=>Number(b.length>1)-Number(a.length>1)||Number(!!b[0].seller)-Number(!!a[0].seller)||cost(a[0])-cost(b[0]))
 return <>
  <div className="hotelFilters">
   {['',...names].map(n=><button className={n===active?'active':''} key={n} onClick={()=>{choose(n);expand(false)}}><Chinese text={n||'全部酒店'}/></button>)}
  </div>
  <StayMap {...{hotels,t,fmt,rates,select,history,shown,toggle}}/>
  {!shown&&(expanded?hotels:hotels.slice(0,5)).map(rows=><section className="hotelRow" key={rows[0].title}>
   <b><Chinese text={rows[0].title} hint="酒店名称"/></b>
   {rows.map((q,i)=><div className="seller" key={q.name+i}>
    <div><span className="rateType">{q.via?'商家':'来源'} · </span><a href={q.url} target="_blank" rel="noreferrer"><Chinese text={q.name} hint="订房平台"/> ↗</a>
     <small>{q.via?'转引 · 谷歌酒店'+(q.ad?' · 推广':''):q.name==='Google 酒店'?'列表参考价 · 未标卖家':'原站报价'}{q.detail&&' · '+q.detail}</small></div>
    <div className="stayCost"><strong>{rates[q.currency]?fmt(q.price/rates[q.currency]):q.price+' '+q.currency}</strong>
     <small>{q.unit==='night'?'每晚 · '+(days(t)-1)+' 晚约 '+(rates[q.currency]?fmt(cost(q)):q.price*(days(t)-1)*t.rooms+' '+q.currency):q.basis}</small></div>
    {history?<small>未复核</small>:<button className="chip" onClick={()=>select(q)}>选用</button>}
   </div>)}
  </section>)}
  {!shown&&hotels.length>5&&<button className="expand" onClick={()=>expand(!expanded)}>{expanded?'收起':'查看全部 '+hotels.length+' 家酒店'}</button>}
 </>
}
