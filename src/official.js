import {airportInfo} from './geography.js'
import {iata} from './places.js'
import {pairs} from './airports.js'

export const directHost='http://127.0.0.1:47432'
export const officialSites={
 '9C':['春秋航空','https://www.ch.com/'],GX:['北部湾航空','https://www.gxairlines.com/'],
 CA:['中国国航','https://www.airchina.com.cn/'],CZ:['南方航空','https://www.csair.com/cn/'],MU:['东方航空','https://www.ceair.com/'],HU:['海南航空','https://www.hainanairlines.com/'],
 MF:['厦门航空','https://www.xiamenair.com/'],ZH:['深圳航空','https://www.shenzhenair.com/'],'3U':['四川航空','https://www.sichuanair.com/'],SC:['山东航空','https://www.sda.cn/'],
 HO:['吉祥航空','https://www.juneyaoair.com/'],JD:['首都航空','https://www.jdair.net/'],KN:['中国联合航空','https://www.flycua.com/'],
 CX:['国泰航空','https://www.cathaypacific.com/'],JL:['日本航空','https://www.jal.co.jp/'],NH:['全日空','https://www.ana.co.jp/'],SQ:['新加坡航空','https://www.singaporeair.com/'],TR:['酷航','https://www.flyscoot.com/'],TG:['泰国航空','https://www.thaiairways.com/'],FD:['泰国亚洲航空','https://www.airasia.com/'],AK:['亚洲航空','https://www.airasia.com/'],VN:['越南航空','https://www.vietnamairlines.com/'],VJ:['越捷航空','https://www.vietjetair.com/'],EK:['阿联酋航空','https://www.emirates.com/'],QR:['卡塔尔航空','https://www.qatarairways.com/'],KE:['大韩航空','https://www.koreanair.com/'],OZ:['韩亚航空','https://flyasiana.com/'],BA:['英国航空','https://www.britishairways.com/'],AF:['法国航空','https://www.airfrance.com/'],LH:['汉莎航空','https://www.lufthansa.com/'],UA:['美国联合航空','https://www.united.com/'],AA:['美国航空','https://www.aa.com/'],DL:['达美航空','https://www.delta.com/']
}
export const sourcesCN={ly:'同程旅行',ume:'航旅纵横',qunar:'去哪儿网',GX:'北部湾航空官网','9C':'春秋航空官网'}
const mainland=s=>airportInfo(s)?.country==='中国'||['BJS','CTU','SHA'].includes(s)
export function officialURL(source,a,b,date){
 if(source==='ly')return 'https://m.ly.com/travel/'+(mainland(a)&&mainland(b)?'flight':'iflight')+'/'+a+'-'+b+'?date='+date
 if(source==='9C')return 'https://flights.ch.com/'+a+'-'+b+'.html?FDate='+date+'&IsNew=1'
 if(source==='ume')return 'https://www.umetrip.com/'
 return officialSites[source]?.[1]
}
export function airlines(t){
 const result=new Set()
 for(const route of t.flightRoutes||[])for(const leg of [route.out,route.back]){
  for(const f of leg?.schedule?.services||[]){
   const code=f.number?.slice(0,2)
   if(officialSites[code])result.add(code)
  }
 }
 for(const ref of t.airRefs||[]){
  for(const n of (ref.number||'').split('-'))if(officialSites[n.slice(0,2)])result.add(n.slice(0,2))
 }
 for(const q of Object.values(t.market?.[1]||{}).flat()){
  const title=q.title||''
  if(officialSites[q.number?.slice(0,2)])result.add(q.number.slice(0,2))
  if(/春航|春秋航空|Spring Airlines/i.test(title))result.add('9C')
  if(/北部湾|GX Airlines/i.test(title))result.add('GX')
  for(const [code,[name]] of Object.entries(officialSites))if(title.includes(name))result.add(code)
 }
 return [...result]
}
export function officialJobs(t){
 const [a,b]=[t.fromCode||iata(t.from),t.toCode||iata(t.to)]
 if(!a||!b||a===b)return []
 const jobs=[]
 function add(source,x,y,date,dir){
  const key=[source,x,y,date].join('-')
  if(!jobs.some(j=>j.key===key))jobs.push({source,key,a:x,b:y,date,dir,url:officialURL(source,x,y,date)})
 }
 for(const back of [false,true]){
  const dir=back?'返程':'去程',date=back?t.end:t.start
  add('ly',back?b:a,back?a:b,date,dir)
  for(const code of airlines(t).filter(s=>s==='9C'||s==='GX')){
   const routes=(t.flightRoutes||[]).filter(r=>pairs(t).some(([x,y])=>x===r.a&&y===r.b)&&[r.out,r.back].some(leg=>leg?.schedule?.services?.some(f=>f.number?.startsWith(code))))
   for(const {a:x,b:y} of routes.length?routes:[{a,b}])add(code,back?y:x,back?x:y,date,dir)
  }
 }
 add('ume',a,b,t.start,'往返')
 return jobs
}
