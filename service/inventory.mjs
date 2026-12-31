import {ages} from '../src/search.js'
import {iata} from '../src/places.js'

// Optional server-side supplier. No API key or raw response is sent to the page.
export function flightParams(t){
 const children=ages(t).filter(a=>a>=2&&a<12).length
 const infants=ages(t).filter(a=>a<2).length
 const adults=t.people+ages(t).length-children-infants
 return {engine:'google_flights',type:'1',departure_id:iata(t.from),arrival_id:iata(t.to),outbound_date:t.start,return_date:t.end,adults,children,infants_on_lap:infants,hl:'zh-CN',currency:'CNY'}
}
export function parseFlights(json,t){
 const rows=[]
 for(const item of [...(json.best_flights||[]),...(json.other_flights||[])]){
  const legs=item.flights
  if(!legs?.length||!Number.isFinite(item.price)||item.price<=0||!legs[0].departure_airport?.time?.startsWith(t.start))continue
  const title=legs.map(leg=>[leg.airline,leg.flight_number,leg.departure_airport.id,leg.departure_airport.time.slice(-5),'→',leg.arrival_airport.id,leg.arrival_airport.time.slice(-5)].filter(Boolean).join(' ')).join(' · ')
  const first=legs[0]
  const outbound=legs.length===1?{legLabel:'去程',from:first.departure_airport.id,to:first.arrival_airport.id,date:t.start,number:first.flight_number,depart:first.departure_airport.time.slice(-5),arrive:first.arrival_airport.time.slice(-5)}:{}
  rows.push({...outbound,price:item.price,currency:'CNY',title,basis:'往返展示价',note:'Google Flights via SerpApi，去程组合对应的往返报价，返程和含税总额请预订时确认',unit:'all'})
 }
 return rows.slice(0,24)
}
export async function inventory(t){
 const params=flightParams(t)
 if(!process.env.WAYGO_SERPAPI_KEY||!params.departure_id||!params.arrival_id)return []
 const data=new URLSearchParams({...params,api_key:process.env.WAYGO_SERPAPI_KEY})
 const response=await fetch('https://serpapi.com/search.json?'+data,{signal:AbortSignal.timeout(18000)})
 if(!response.ok)return []
 return parseFlights(await response.json(),t)
}
