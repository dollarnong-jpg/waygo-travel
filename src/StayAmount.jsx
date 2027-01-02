import React from 'react'
import {stayCost} from './core'
export default function StayAmount({q,t,rates,fmt}){
 const stay=stayCost(q,t)
 const amount=v=>rates[q.currency]?fmt(v/rates[q.currency]):v.toFixed(2)+' '+q.currency
 return <div className="stayCost">
  <strong>{stay.estimate?'暂估':'全程'} {amount(stay.amount)}</strong>
  <small>{stay.nightly?'每间每晚':'每间每晚均价'} {amount(stay.perNight)} × {stay.rooms} 间 × {stay.nights} 晚</small>
  {q.currency!=='CNY'&&rates[q.currency]&&<small>原币 {q.price.toLocaleString('zh-CN')} {q.currency} / {stay.nightly?'间夜':'全程'}</small>}
  {stay.estimate&&<small>平台未注明计价单位，请核对</small>}
 </div>
}
