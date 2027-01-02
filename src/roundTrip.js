import {pairs} from './airports.js'
import {total} from './core.js'
import {familyFare,legOf} from './familyFare.js'
import {travelers} from './search.js'

const directions=['去程','返程']
const cents=n=>Math.round(n*100)/100
const unpricedTax=q=>/未税|税费待核/.test(q.basis||q.memo)
const code=q=>q.number||q.title?.match(/^([A-Z0-9]{2}\s?\d{1,4})\b/)?.[1].replace(' ','')
function route(q){
 // Older saved offers kept airport codes only in the flight title.
 const codes=q.title?.match(/\b([A-Z]{3})(?:\s+\d\d:\d\d)?\s*[→–—-]\s*([A-Z]{3})\b/)
 const a=q.from||codes?.[1],b=q.to||codes?.[2]
 return legOf(q)==='返程'?[b,a]:[a,b]
}
function compatible(a,b){
 const [x,y]=route(a),[u,v]=route(b)
 return (!x||!u||x===u)&&(!y||!v||y===v)
}
function currentFares(t,rates,now){
 const routes=pairs(t)
 const count=travelers(t)
 return Object.values(t.market?.[1]||{}).flat().flatMap(q=>{
  const rate=q.currency==='CNY'?1:rates[q.currency]
  if(!(rate>0&&q.price>0&&q.at>now-1800000&&q.at<=now+60000)||q.history||q.scope||/历史|未复核|待核对|参考价/.test(q.basis))return []
  const d=legOf(q)
  if(d){
   if(!directions.includes(d)||q.date!==(d==='去程'?t.start:t.end))return []
   if(q.unit==='all'){
    if(q.partyBasis!==count+' 人单程含税价')return []
   }else if(q.unit!=='adult'||!q.directSource)return []
  }else if(q.unit!=='all'||q.basis!==count+' 人往返含税价')return []
  const [a,b]=route(q)
  if((a||b)&&!routes.some(([x,y])=>(!a||a===x)&&(!b||b===y)))return []
  return [{...q,kind:1,selected:false,original:q.price,rate,price:q.price/rate,childPrices:q.childPrices?.map(n=>n==null?null:n/rate)}]
 })
}

// Use complete, tax-inclusive combinations first. Never add a full return
// fare to a one-way selection, or infer a missing fare by doubling the other.
export function bestCombination(t,rows,selected=[]){
 const available=rows.filter(q=>selected.every(s=>compatible(s,q)))
 const side=d=>available.filter(q=>legOf(q)===d)
 const missing=directions.filter(d=>!selected.some(q=>legOf(q)===d))
 if(!missing.length)return []
 const options=selected.length?side(missing[0]).map(q=>[q]):[
  ...side('').map(q=>[q]),
  ...side('去程').flatMap(o=>side('返程').filter(b=>compatible(o,b)).map(b=>[o,b]))
 ]
 const ranked=options.map(items=>({items,tax:items.some(unpricedTax),amount:items.reduce((n,q)=>n+total(q,t),0)}))
 return ranked.sort((a,b)=>a.tax-b.tax||a.amount-b.amount||a.items.length-b.items.length)[0]?.items||[]
}

export function flightCosts(t,rates,now=Date.now()){
 const selected=t.offers.filter(q=>q.kind===1&&q.selected)
 const current=currentFares(t,rates,now)
 const picked=selected.map(q=>{
  if(!legOf(q)||q.booked||q.unit!=='adult'||!unpricedTax(q)||!code(q)||q.currency!=='CNY')return q
  const match=current.find(v=>v.currency==='CNY'&&v.name===q.name&&legOf(v)===legOf(q)&&v.date===q.date&&
   code(v)===code(q)&&compatible(v,q)&&v.basePrice===q.price&&v.adultTax>=0&&v.price===q.price+v.adultTax)
  // Only enrich a matching base price in the budget. Never rewrite the saved ticket.
  return match?{...q,price:match.price,taxAdded:match.adultTax,basis:match.basis}:q
 })
 const whole=picked.some(q=>!legOf(q))
 const auto=whole?[]:bestCombination(t,current,picked)
 const items=[...picked,...auto]
 const split=items.length>0&&items.every(q=>legOf(q))
 const pending=split?directions.find(d=>!items.some(q=>legOf(q)===d)):undefined
 const tax=items.some(unpricedTax)
 const childEstimate=items.some(q=>familyFare(q,t)?.estimated)
 const estimate=!!(items.some(q=>q.reference)||auto.length||childEstimate||tax||picked.some(q=>q.taxAdded!=null))
 const sum=arr=>cents(arr.reduce((n,q)=>n+total(q,t),0))
 const legs=(split?directions:['往返']).map(direction=>{
  const quotes=items.filter(q=>(legOf(q)||'往返')===direction)
  return {direction,quotes,automatic:quotes.some(q=>auto.includes(q)),value:quotes.length?sum(quotes):undefined}
 })
 return {name:'机票',kind:1,legs,estimate,childEstimate,automatic:auto.length>0,auto,pending,
  value:items.length&&!pending?sum(items):undefined,known:pending?sum(items):undefined,
  note:!items.length?'待确认':[pending?pending+'待补价':auto.length===1&&split?'自动匹配'+legOf(auto[0]):auto.length?'自动匹配':'已选',
   travelers(t)+' 人',tax?'税费待核':''].filter(Boolean).join(' · ')}
}
