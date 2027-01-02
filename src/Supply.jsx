import {stayCost} from './core'
import React from 'react'
import {platformCN} from './language'
import Chinese from './Chinese'
import {accountAction} from './platforms'
export const canonical=n=>({'携程':'携程旅行','去哪儿':'去哪儿网',Trip:'Trip.com','Airbnb':'爱彼迎','Klook':'Klook 客路'}[n]||n)
export default function Supply({t,kind,sources,state,items,pending,offline,fmt,rates,filter,choose,verify,verifying}){
 const list=sources.filter(s=>s.name!=='FlightConnections')
 const primary=kind===2?['美团','携程旅行','去哪儿网','Trip.com']:['携程旅行','去哪儿网','Trip.com','Google Flights']
 const available=list.filter(s=>items.some(q=>canonical(q.name)===s.name))
 const shown=kind===2?primary:[...new Set([...primary,...available.map(p=>p.name)])]
 return <>
  <div className="supplierStrip">
   {shown.map(n=>{
    const rows=items.filter(q=>canonical(q.name)===n)
    const result=state[n],direct=rows.some(q=>!q.via)
    const best=rows.filter(q=>rates[q.currency]).sort((a,b)=>a.price/rates[a.currency]-b.price/rates[b.currency])[0]
    const status=result?.status||(pending?'正在查询':'未连接')
    const action=accountAction(status)
    const label=action||(/超时/.test(status)?'超时':pending&&!result?'查询中':offline?'服务未连接':/原站跳转首页/.test(status)?'原站未返回':/目的地/.test(status)?'城市未匹配':/搜索框为空/.test(status)?(n==='去哪儿网'?'请用客户端查价':'机场未带入'):status)
    const content=<><b><Chinese text={n} cn={platformCN(n)}/></b><span>{rows.length?(direct?'原站':'转引')+' · '+rows.length+' 条':label}</span>
      {result?.reused&&<small>已复用本机资料</small>}
      {best&&rows.every(r=>r.basis===best.basis)&&<small>{kind===2?(stayCost(best,t).estimate?'每晚暂估 ':best.unit==='night'?'每晚 ':'全程 '):kind===1&&best.direction?'单程 ':''}{fmt(best.price/rates[best.currency])} 起</small>}</>
    if(result&&!offline&&!rows.length)return <button key={n} disabled={!!verifying} onClick={()=>verify(n)} title={status+' · 使用本机资料打开原站'}>{content}{!action&&<small>{verifying===n?'核对中':'原站核对 ↗'}</small>}</button>
    return rows.length?<button key={n} className={filter===n?'selected':''} onClick={()=>choose(filter===n?'':n)}>{content}</button>:
     <a key={n} title={status} href={list.find(s=>s.name===n)?.url} target="_blank" rel="noreferrer">{content}</a>
   })}
  </div>
  {filter&&<button className="link" onClick={()=>choose('')}>正在看{platformCN(filter)} · 显示全部平台</button>}
 </>
}
