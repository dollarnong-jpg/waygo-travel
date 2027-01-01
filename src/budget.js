import {familyFare,legOf} from './familyFare.js'
import {total,chosen,categories,days,stayCost} from './core.js'
import {travelers} from './search.js'
export const extras=['餐饮','市内交通','其他']
export function budget(t,rates,now=Date.now()){
 const saved=chosen(t)
 const cents=n=>Math.round(n*100)/100
 const lines=[1,2,3].map(kind=>{
  const name=categories[kind]
  const items=saved.filter(q=>q.kind===kind)
  if(items.length){
   const estimate=items.some(q=>familyFare(q,t)?.estimated||q.kind===2&&stayCost(q,t).estimate)
   const stay=kind===2&&items.length===1?stayCost(items[0],t):undefined
   const fees=kind===1&&items.some(q=>/未税|税费待核/.test(q.memo))?' · 税费待核':''
   const dirs=new Set(items.map(legOf))
   const leg=kind===1&&dirs.size===1&&legOf(items[0])?' · 仅'+legOf(items[0]):kind===1&&dirs.has('去程')&&dirs.has('返程')?' · 往返':''
   const party=kind===1&&travelers(t)>t.people&&items.some(q=>q.unit==='adult')?' · '+t.people+'大'+t.childAges.length+'小':''
   return {name,kind,stay,details:kind===1?items.filter(q=>q.unit==='adult'):[],value:cents(items.reduce((sum,q)=>sum+total(q,t),0)),estimate,note:'已选 '+items.length+' 项'+party+leg+fees}
  }
  let rows=Object.values(t.market?.[kind]||{}).flat().filter(q=>q.price>0&&rates[q.currency]>0&&q.at>now-1800000&&!/历史|未复核|待核对/.test(q.basis))
  const value=q=>total(q,t)/rates[q.currency]
  if(kind===1){
   const [out,back]=['去程','返程'].map((direction,i)=>rows.filter(q=>q.direction===direction&&q.date===(i?t.end:t.start)&&q.unit==='all'&&q.partyBasis===travelers(t)+' 人单程含税价').sort((a,b)=>value(a)-value(b))[0])
   rows=rows.filter(q=>q.unit==='all'&&!q.direction&&q.basis===travelers(t)+' 人往返含税价')
   if(out&&back)rows.push({title:out.title+' / '+back.title,name:[...new Set([out.name,back.name])].join(' · '),unit:'all',price:value(out)+value(back),currency:'CNY',split:true})
  }
  if(kind===2)rows=rows.filter(q=>q.unit==='night'&&t.rooms===1&&q.detail&&/位房客|位成人/.test(q.detail)&&q.price/rates[q.currency]>=10||q.unit==='all'&&q.basis===(days(t)-1)+' 晚展示总价')
  if(kind===3)rows=[]
  const best=rows.sort((a,b)=>value(a)-value(b))[0]
  if(!best)return {name,kind,note:kind===3?'按选用票种计':'待确认'}
  return {name,kind,value:cents(value(best)),estimate:true,automatic:true,stay:kind===2?stayCost({...best,price:best.price/rates[best.currency]},t):undefined,note:(kind===1?(best.split?'两张单程合计':'全员往返'):'共 '+(days(t)-1)+' 晚')+' · '+best.name,title:best.title}
 })
 const extra=extras.map(name=>({name,value:t.costs?.[name]??undefined}))
 const included=[...lines,...extra].filter(q=>Number.isFinite(q.value))
 const sum=arr=>cents(arr.reduce((s,q)=>s+q.value,0))
 return {lines,extra,amount:included.length?sum(included):null,estimated:included.some(q=>q.estimate),confirmed:sum(included.filter(q=>!q.estimate)),missing:[...lines,...extra].filter(q=>q.value==null).map(q=>q.name)}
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
