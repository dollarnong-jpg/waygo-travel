import {flightCosts} from './roundTrip.js'
import {legOf} from './familyFare.js'
import {total,chosen,categories,days,stayCost} from './core.js'
export const extras=['餐饮','市内交通','其他']
export function budget(t,rates,now=Date.now()){
 const saved=chosen(t)
 const cents=n=>Math.round(n*100)/100
 const lines=[1,2,3].map(kind=>{
  if(kind===1)return flightCosts(t,rates,now)
  const name=categories[kind],items=saved.filter(q=>q.kind===kind)
  if(items.length){
   const estimate=kind===2&&items.some(q=>stayCost(q,t).estimate||!q.booked&&/参考价/.test(q.basis||q.memo))
   const stay=kind===2&&items.length===1?stayCost(items[0],t):undefined
   return {name,kind,stay,value:cents(items.reduce((sum,q)=>sum+total(q,t),0)),estimate,note:'已选 '+items.length+' 项'}
  }
  if(kind===3)return {name,kind,note:'按选用票种计'}
  const value=q=>stayCost(q,t).amount/rates[q.currency]
  const best=Object.values(t.market?.[kind]||{}).flat()
   .filter(q=>q.price>0&&rates[q.currency]>0&&q.at>now-1800000&&!/历史|未复核|待核对/.test(q.basis))
   .filter(q=>q.unit==='night'&&t.rooms===1&&q.detail&&/位房客|位成人/.test(q.detail)&&q.price/rates[q.currency]>=10||q.unit==='all'&&q.basis===(days(t)-1)+' 晚展示总价')
   .sort((a,b)=>value(a)-value(b))[0]
  if(!best)return {name,kind,note:'待确认'}
  return {name,kind,value:cents(value(best)),estimate:true,automatic:true,stay:stayCost({...best,price:best.price/rates[best.currency]},t),note:'共 '+(days(t)-1)+' 晚 · '+best.name,title:best.title}
 })
 const extra=extras.map(name=>({name,value:t.costs?.[name]??undefined}))
 const included=[...lines,...extra].map(q=>q.pending?{...q,value:q.known}:q).filter(q=>Number.isFinite(q.value))
 const sum=arr=>cents(arr.reduce((s,q)=>s+q.value,0))
 return {lines,extra,amount:included.length?sum(included):null,estimated:included.some(q=>q.estimate),confirmed:sum(included.filter(q=>!q.estimate)),missing:[...lines,...extra].filter(q=>q.value==null).map(q=>q.pending?q.pending+q.name:q.name)}
}

// Room-night rates cover the whole stay. Keep opposite directions,
// separate child fares and confirmed bookings when replacing an offer.
export function conflicts(a,b){
 if(!a.selected||!b.selected||a.id&&a.id===b.id||a.kind!==b.kind)return false
 if(a.kind===2)return true
 if(a.kind!==1)return false
 if(legOf(a)&&legOf(b)&&legOf(a)!==legOf(b))return false
 return !(['adult','child'].includes(a.unit)&&['adult','child'].includes(b.unit)&&a.unit!==b.unit)
}
export function saveOffer(offers,item,replace=true){
 return [...offers.filter(q=>q.id!==item.id).map(q=>replace&&!q.booked&&conflicts(q,item)?{...q,selected:false}:q),item]
}
