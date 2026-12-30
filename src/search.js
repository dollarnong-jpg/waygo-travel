import {airportInfo} from './geography.js'
// A trip written before family search was introduced contains adults only.
export const ages=t=>t.childAges??[]
export const validAges=t=>Array.isArray(ages(t))&&ages(t).every(n=>Number.isInteger(n)&&n>=0&&n<=17)
export const travelers=t=>t.people+ages(t).length
export const party=t=>t.people+' 位成人'+(ages(t).length?' · '+ages(t).length+' 名儿童（'+ages(t).map(a=>a+' 岁').join('、')+'）':'')
export const sameSearch=(a,b)=>['from','to','start','end','people','rooms'].every(k=>a[k]===b[k])&&['fromCode','toCode'].every(k=>(a[k]||'')===(b[k]||''))&&ages(a).join(',')===ages(b).join(',')&&ages(a).length===ages(b).length
export function criteria({from,to,start,end,people,rooms,childAges=[],fromCode,toCode}){
 return {from,to,start,end,people,rooms,childAges,...(airportInfo(fromCode)?{fromCode}:{}),...(airportInfo(toCode)?{toCode}:{})}
}
// Google Travel search links use length-delimited date, itinerary and passenger fields.
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const block=(id,bytes)=>[id,...(bytes.length<128?[bytes.length]:[128+bytes.length%128,bytes.length>>7]),...bytes]
const chars=s=>[...new TextEncoder().encode(s)]
const airport=code=>[8,1,...block(18,chars(code))]
const leg=(a,b,date)=>block(26,[...block(18,chars(date)),...block(106,airport(a)),...block(114,airport(b))])
export function flights(t,a,b,oneWay=false){
 const base='https://www.google.com/travel/flights'
 if(!a||!b)return base+'?q='+encodeURIComponent('Flights from '+t.from+' to '+t.to+' on '+t.start+' returning '+t.end+' for '+party(t))+'&curr=CNY'
 const pax=[...Array(t.people).fill(1),...ages(t).map(v=>v<2?4:v<12?2:1)]
 const data=[8,28,16,2,...leg(a,b,t.start),...(oneWay?[]:leg(b,a,t.end)),...pax.flatMap(n=>[64,n]),72,1,112,1,130,1,11,8,...Array(9).fill(255),1,152,1,oneWay?2:1]
 return base+'/search?tfs='+encode(data)+'&hl=zh-CN&curr=CNY'
}
export function hotelSearch(t,nights){
 function date(s){const [y,m,d]=s.split('-').map(Number);return [8,128+(y%128),y>>7,16,m,24,d]}
 const range=[...block(10,date(t.start)),...block(18,date(t.end)),24,nights]
 const guests=[...Array.from({length:t.people},()=>block(10,[8,3])).flat(),...ages(t).flatMap(a=>block(10,[8,2,16,Math.max(1,a)])),16,t.rooms]
 const ts=encode([8,1,...block(18,guests),...block(26,[10,2,26,0,...block(18,[...block(18,range),50,2,8,1])])])
 return 'https://www.google.com/travel/search?q='+encodeURIComponent(t.to+' 酒店')+'&qs=CAE4AA&ts='+ts+'&ap=MAE&hl=zh-CN&curr=CNY'
}

// Keep the original city names when a platform also accepts airport codes.
export function qunar(t,fromCode,toCode){
 const {from,to,start,end,people,rooms,keyword}=t
 const air=new URLSearchParams({searchDepartureAirport:from,searchArrivalAirport:to,searchDepartureTime:start,searchReturnTime:end,fromCode,toCode,startSearch:'true',adultCount:people,childCount:ages(t).length})
 const hotel=new URLSearchParams({city:to,checkInDate:start,checkOutDate:end,adultCount:people,roomCount:rooms,childAges:ages(t).join(',')})
 const tickets='https://touch.piao.qunar.com/touch/list.htm?keyword='
 return ['','https://flight.qunar.com/site/roundtrip_list.htm?'+air,'https://touch.qunar.com/hotel/hotellist?'+hotel,tickets+encodeURIComponent(keyword||to),tickets+encodeURIComponent(to)]
}
