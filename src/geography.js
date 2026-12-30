import {airfields,towns} from './world.js'

const normalize=s=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\s.·'’-]/g,'')
const regions=new Intl.DisplayNames(['zh-CN'],{type:'region'})
const index=new Map(),byCode=new Map(),airportNames=[],cityNames=[]
for(const [code,name,country,airport] of airfields){
 const row={code,name,country:regions.of(country),airport}
 byCode.set(code,row)
 airportNames.push([normalize([code,name,airport].join('|')),row])
}
for(const [aliases,region,lat,lng,air] of towns){
 const names=aliases.split('|'),en=names[0],zh=names.find(s=>/[一-龥]/.test(s))
 const row={en,zh,country:regions.of(region),lat,lng,air}
 const keys=[...new Set(names.map(normalize))]
 for(const key of keys){
  if(!key)continue
  if(!index.has(key))index.set(key,[])
  index.get(key).push(row)
 }
 cityNames.push([keys,row])
}
export const airportInfo=code=>byCode.get(code)
const options=row=>row?.air?row.air.split(',').map(s=>({...byCode.get(s.slice(0,3)),km:Number(s.slice(3))})):[]
function exact(s){
 const [name,country]=s.split('，')
 const cities=index.get(normalize(name))||[]
 return country?cities.filter(c=>c.country===country):cities
}
const hubs={LON:'LHR',ROM:'FCO',SPK:'CTS',TYO:'HND',NYC:'JFK',PAR:'CDG',BJS:'PEK',YTO:'YYZ',SEL:'ICN',OSA:'KIX'}
export function town(s,hint){
 const rows=exact(s)
 const code=hubs[hint]||hint
 if(code){
  const match=rows.find(row=>row.air.includes(code))
  if(match)return match
  if(s===hint||s.toUpperCase()===hint||!rows.length||s==='奥克兰'){
   const primary=cityNames.find(([,row])=>row.air.includes(code))
   if(primary)return primary[1]
  }
 }
 return rows.length===1?rows[0]:null
}
export const nearbyAirports=(s,hint)=>options(town(s,hint))
export function findCities(s){
 const key=normalize(s)
 if(!key)return []
 const results=[...exact(s)]
 if(key.length>1||/[一-龥]/.test(key)){
  for(const [aliases,row] of cityNames){
   if(results.length>=6)break
   if(aliases.some(a=>a.startsWith(key))&&!results.includes(row))results.push(row)
  }
 }
 return results.slice(0,6).map(row=>{
  const name=row.zh||row.en
  const value=exact(name).length>1||name==='奥克兰'?name+'，'+row.country:name
  return {...row,value,codes:options(row).map(a=>a.code)}
 })
}
export function findAirports(s){
 const key=normalize(s)
 if(!key)return []
 const rows=new Set([airportInfo(s.trim().toUpperCase())])
 const result=nearbyAirports(s)
 for(const a of result)rows.add(airportInfo(a.code))
 if(key.length>=2)for(const [text,row] of airportNames){
  if(rows.size>=8)break
  if(text.includes(key))rows.add(row)
 }
 return Array.from(rows).filter(Boolean)
}
