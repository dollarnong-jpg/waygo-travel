import {ages} from './search.js'

export const legOf=q=>q.direction||(/去程单程/.test(q.memo)?'去程':/返程单程/.test(q.memo)?'返程':'')
export function separateChildren(q,t){
 const dir=legOf(q)
 return q.selected&&t.offers?.some(other=>other.selected&&other.kind===1&&other.unit==='child'&&
  (dir&&legOf(other)?legOf(other)===dir:other.date===q.date))
}
// Prices are in the same currency as q.price. An absent child breakdown
// must never become a free ticket or be presented as a confirmed child fare.
export function familyFare(q,t,standalone=false){
 if(q.kind!==1||q.unit!=='adult')return null
 const extra=!standalone&&separateChildren(q,t)
 const adultTotal=q.price*t.people
 const kids=extra?[]:ages(t).map((age,i)=>{
  const value=q.childPrices?.[i]
  const known=Number.isFinite(value)&&value>=0
  return {age,amount:known?value:q.price,estimated:!known}
 })
 return {adultTotal,kids,extra,estimated:kids.some(k=>k.estimated),total:kids.reduce((n,k)=>n+k.amount,adultTotal)}
}
export function fareText(q,t,fmt,standalone=false){
 const f=familyFare(q,t,standalone)
 if(!f)return ''
 return ['成人 '+fmt(q.price)+' × '+t.people,...f.kids.map(k=>(k.age<2?'婴儿':'儿童')+'（'+k.age+' 岁）'+(k.estimated?'暂估 ':'')+fmt(k.amount)),...(f.extra?['儿童票已另计']:[])].join(' · ')
}
