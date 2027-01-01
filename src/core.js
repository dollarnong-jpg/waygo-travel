import {familyFare} from './familyFare.js'
import {timetable} from './airPrice.js'
import hotelCities from './hotelCities.js'
import {town} from './geography.js'
import {qunar,ages,flights,hotelSearch,travelers} from './search.js'
import {pairs,routeURL} from './airports.js'
import {city,iata} from './places.js'
export const categories=['综合比价','机票','酒店','景点门票','攻略']
export const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const asDate=d=>new Date(d+'T12:00:00')
export function shift(s,n){let d=asDate(s);d.setDate(d.getDate()+n);return iso(d)}
export const days=t=>1+Math.round((asDate(t.end)-asDate(t.start))/86400000)
export const dateLabel=s=>asDate(s).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})
export const enc=encodeURIComponent
export const mapLink=q=>'https://www.google.com/maps/search/?api=1&query='+enc(q)
export function directions(stops,place){
 const a=stops.map(s=>s.name+' '+place)
 if(a.length<2)return mapLink(a[0]||place)
 return 'https://www.google.com/maps/dir/?api=1&origin='+enc(a[0])+'&destination='+enc(a.at(-1))+(a.length>2?'&waypoints='+enc(a.slice(1,-1).join('|')):'')
}
export function providers(t){
 const {from,to,start,end,people,rooms}=t, a=t.fromCode||iata(from),b=t.toCode||iata(to),n=enc(city(to)?.en||(to.includes('，')?'':town(to,iata(to))?.en)||to),cn=enc(to),h=enc(to+' 酒店'),x=enc(t.keyword||to+' 景点'),f=a&&b,google=s=>'https://www.google.com/search?q='+enc(s)
 const kids=ages(t),infants=kids.filter(a=>a<2).length,children=kids.length-infants
 const booking=kids.length?'&group_children='+kids.length+kids.map(age=>'&age='+age).join(''):''
 const agoda=kids.length?'&children='+kids.length+'&childAges='+enc(kids.join(',')):''
 const skyscanner=children?'&childrenv2='+enc(kids.filter(a=>a>=2).join('|')):''
 const townName=city(to)?.name||town(to)?.zh||to.replace(/市$/,'')
 const cityID=Object.hasOwn(hotelCities,townName)?'&city='+hotelCities[townName]:''
 const family='&children='+kids.length+'&childages='+enc(kids.join(','))
 const q=qunar(t,a,b)
 let groups=[[],[
 ['去哪儿网',q[1]],
 ['Google Flights',flights(t,a,b)],
 ['携程旅行',f?'https://flights.ctrip.com/online/list/round-'+a.toLowerCase()+'-'+b.toLowerCase()+'?depdate='+start+'_'+end+'&cabin=y_s_c_f&adult='+(people+kids.filter(a=>a>=12).length)+'&child='+kids.filter(a=>a>=2&&a<12).length+'&infant='+infants:'https://flights.ctrip.com/'],
 ['Trip.com',f?'https://www.trip.com/flights/showfarefirst?triptype=rt&dcity='+a+'&acity='+b+'&ddate='+start+'&rdate='+end+'&quantity='+(people+kids.filter(a=>a>=12).length)+'&childqty='+kids.filter(a=>a>=2&&a<12).length+'&babyqty='+infants+'&class=y&curr=CNY':'https://www.trip.com/flights/'],
 ['Skyscanner',f?'https://www.skyscanner.net/transport/flights/'+a.toLowerCase()+'/'+b.toLowerCase()+'/'+start.slice(2).replaceAll('-','')+'/'+end.slice(2).replaceAll('-','')+'/?adultsv2='+people+skyscanner:'https://www.skyscanner.net/'],
 ['KAYAK','https://www.kayak.com/flights/'+(f?a+'-'+b:enc(from)+'-'+cn)+'/'+start+'/'+end+'/'+people+'adults?sort=price_a'],
 ...(timetable(t)?[['12Go',timetable(t).url]]:[]),
 ['FlightConnections',pairs(t).length?routeURL(...pairs(t)[0]):'https://www.flightconnections.com/']
 ],[
 ['去哪儿网',q[2]],
 ['Booking.com','https://www.booking.com/searchresults.zh-cn.html?ss='+cn+'&checkin='+start+'&checkout='+end+'&group_adults='+people+'&no_rooms='+rooms+'&selected_currency=CNY'+booking],
 ['Agoda','https://www.agoda.com/zh-cn/search?textToSearch='+n+'&checkIn='+start+'&checkOut='+end+'&rooms='+rooms+'&adults='+people+'&currency=CNY'+agoda],
 ['Hotels.com','https://www.hotels.com/Hotel-Search?destination='+n+'&startDate='+start+'&endDate='+end+'&adults='+Array.from({length:rooms},(_,i)=>Math.floor(people/rooms)+(i<people%rooms?1:0)).join('%2C')],
 ['爱彼迎','https://www.airbnb.com/s/'+n+'/homes?checkin='+start+'&checkout='+end+'&adults='+people+(kids.length?'&children='+children+'&infants='+infants:'')],
 ['携程旅行','https://hotels.ctrip.com/hotels/list?cityname='+cn+'&checkin='+start+'&checkout='+end+'&adult='+people+'&room='+rooms+family+cityID],
 ['Trip.com','https://www.trip.com/hotels/list?cityName='+n+'&checkin='+start+'&checkout='+end+'&adult='+people+'&room='+rooms+family+cityID],
 ['美团','https://i.meituan.com/awp/h5/hotel/search/search.html?cityName='+cn+'&checkIn='+start+'&checkOut='+end+'&adult='+people+'&room='+rooms+family],
 ['Google 酒店',hotelSearch(t,days(t)-1)]
 ],[
 ['去哪儿网',q[3]],
 ['Headout','https://www.headout.com/search/?q='+(t.keyword?enc(t.keyword):n)],
 ['Klook 客路','https://www.klook.com/zh-CN/search/result/?query='+x],
 ['携程旅行','https://you.ctrip.com/searchsite/sight/?query='+x],
 ['美团','https://www.meituan.com/s/'+x+'/'],
 ['Trip.com','https://www.trip.com/travel-guide/search/?keyword='+(t.keyword?enc(t.keyword):n)],
 ['GetYourGuide','https://www.getyourguide.com/s/?q='+(t.keyword?x:n)],
 ['Viator','https://www.viator.com/searchResults/all?text='+(t.keyword?x:n)]
 ],[
 ['去哪儿网',q[4]],
 ['小红书','https://www.xiaohongshu.com/search_result?keyword='+cn+enc(' 旅行攻略')],
 ['抖音','https://www.douyin.com/search/'+enc(to+' 旅游攻略')],
 ['维基导游','https://zh.wikivoyage.org/zh-cn/'+cn],
 ['Instagram','https://www.instagram.com/explore/tags/'+enc((city(to)?.en||town(to,iata(to))?.en||to).replace(/\s/g,'').toLowerCase())+'/'],
 ['Google Maps',mapLink(to+' 景点')],['Google 搜索',google(to+' '+days(t)+'天 自由行攻略')],
 ['马蜂窝','https://www.mafengwo.cn/search/q.php?q='+cn],['大众点评','https://www.dianping.com/search/keyword/1/0_'+cn]
 ]]
 return groups.map((g,kind)=>g.map(([name,url])=>({kind,name,url})))
}
export const hasPos=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lng)
export function dist(a,b){
 if(!hasPos(a)||!hasPos(b))return 0
 const r=Math.PI/180,v=Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lng-b.lng)*r/2)**2
 return 12742*Math.asin(Math.sqrt(Math.min(1,v)))
}
export const length=arr=>arr.slice(1).reduce((n,p,i)=>n+dist(arr[i],p),0)
export function optimize(points){
 // Shortest open path for small daily groups. Keep unknown locations at the end.
 let a=points.filter(hasPos), rest=points.filter(p=>!hasPos(p))
 if(a.length<3)return [...a,...rest]
 if(a.length>12){
 let path=[a.shift()]
 while(a.length){let p=path.at(-1);a.sort((x,y)=>dist(x,p)-dist(y,p));path.push(a.shift())}
 return [...path,...rest]
 }
 const memo=new Map()
 function walk(mask,last){
 if(!mask)return {cost:0,seq:[]}
 const key=mask*16+last
 if(memo.has(key))return memo.get(key)
 let best={cost:Infinity}
 for(let i=0;i<a.length;i++)if(mask&(1<<i)){
 let item=walk(mask^(1<<i),i),cost=item.cost+(last<0?0:dist(a[last],a[i]))
 if(cost<best.cost)best={cost,seq:[a[i],...item.seq]}
 }
 memo.set(key,best);return best
 }
 return [...walk((1<<a.length)-1,-1).seq,...rest]
}
export function plan(pts,num,pace=3){
 const left=pts.slice(0,num*pace)
 return Array.from({length:num},(_,i)=>{
 const count=Math.ceil(left.length/(num-i))
 if(!count)return []
 const first=left.shift()
 left.sort((a,b)=>dist(first,a)-dist(first,b))
 return optimize([first,...left.splice(0,count-1)])
 })
}
export async function nearby(q,signal){
 const wiki=async params=>{
 const res=await fetch('https://zh.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',origin:'*',prop:'coordinates',...params}),{signal})
 if(!res.ok)throw Error()
 return Object.values((await res.json()).query?.pages||{}).filter(p=>p.coordinates?.[0]).map(p=>({name:p.title,lat:p.coordinates[0].lat,lng:p.coordinates[0].lon}))
 }
 const p=town(q,iata(q))||(await wiki({titles:q,redirects:1,converttitles:1}))[0]
 if(!p)return []
 return (await wiki({generator:'geosearch',ggscoord:p.lat+'|'+p.lng,ggsradius:10000,ggslimit:50})).filter(v=>/寺|园|堂|宫|广场|博物|塔|湖|美术|公園|館|城堡|公园|神社|教堂|大桥|古城|山|市場|劇院|宫殿|花園|遺址|海灘|廣場|市場|海滩|剧院|大橋|美術/.test(v.name)).slice(0,20)
}
// Do not multiply an explicit whole-stay total or a user-confirmed rate.
// Older imports with no price unit were saved as 'all' by default.
export function stayCost(q,t){
 const nights=days(t)-1,rooms=t.rooms,count=nights*rooms
 const label=q.basis||q.memo||''
 const estimate=!q.confirmedUnit&&(!q.booked||q.unit==='night')&&!!(q.basis||q.sourceAt)&&/^平台展示价(?:$| ·|，)/.test(label)
 const nightly=q.unit==='night'||estimate
 const amount=nightly?q.price*count:q.price
 return {rooms,nights,nightly,estimate,amount,perNight:count?amount/count:null}
}
export function total(q,t){
 if(q.kind===2)return stayCost(q,t).amount
 return familyFare(q,t)?.total??q.price*({all:1,person:travelers(t),adult:t.people,child:ages(t).length,night:(days(t)-1)*t.rooms}[q.unit]??1)
}
export const chosen=t=>t.offers.filter(q=>q.selected)
export const cleanURL=str=>{try{let u=new URL(str);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
export const units={all:'全程总价',person:'每人同价',adult:'每位成人',child:'每名儿童',night:'每间每晚'}
