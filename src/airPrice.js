import {town} from './geography.js'
import {city,iata} from './places.js'
const slug=s=>(city(s)?.en||town(s,iata(s))?.en||s).normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
export function timetable(t,back=false){
 const [from,to]=back?[t.to,t.from]:[t.from,t.to]
 const a=slug(from),b=slug(to)
 if(!a||!b||a===b)return
 return {url:'https://12go.asia/en/flights/'+a+'/'+b+'?date='+(back?t.end:t.start)+'&people=1',from:iata(from),to:iata(to),direction:back?'返程':'去程',date:back?t.end:t.start}
}
const number=n=>String(n||'').replace(/\s/g,'').toUpperCase()
// A route-wide minimum, another segment in a connection or a different date
// must never become a bookable price next to a flight number.
export function matchFares(f,leg,label,a,b,items,refs){
 const n=number(f.number)
 if(!/^[A-Z\d]{2}\d{1,4}[A-Z]?$/.test(n))return []
 const same=q=>(q.legLabel||q.direction)===label&&number(q.number)===n&&q.from===a&&q.to===b&&q.price>0&&q.currency
 return [...(leg?.schedule?.matched?items.filter(q=>same(q)&&q.date===leg.schedule.iso&&q.depart===f.depart&&q.arrive===f.arrive):[]),
 ...refs.filter(q=>same(q)&&q.scope==='flight')]
}

// Only join a listed direct flight when the card identifies a unique leg.
// A round-trip fare remains a round-trip price, even next to the outbound.
export function identifyLeg(title,date,legLabel='去程'){
 const codes=title.match(/\b([A-Z]{3})\s*[–—→-]\s*([A-Z]{3})\b/)
 const times=title.match(/\b\d{2}:\d{2}\b/g)||[]
 const ids=[...title.matchAll(/\b([A-Z][A-Z0-9]|\d[A-Z])\s?(\d{2,4}[A-Z]?)\b/g)]
 if(!codes||times.length!==2||ids.length!==1||!/直飞|nonstop|non-stop/i.test(title)||/中转|经停|转机/.test(title))return {}
 return {from:codes[1],to:codes[2],number:ids[0][1]+ids[0][2],depart:times[0],arrive:times[1],date,legLabel}
}

// The timetable is a single passenger estimate. Its date is the requested
// trip date, never a confirmation of availability on that date.
export function referenceOffer(q){
 return {...q,kind:1,unit:'adult',reference:true,
  title:q.number.replaceAll('-',' → ')+' · '+q.from+' '+q.depart+' → '+q.to+' '+q.arrive,
  note:'非指定日期 · 班期、余位及税费待核'}
}
