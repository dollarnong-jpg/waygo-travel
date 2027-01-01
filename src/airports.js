import {town} from './geography.js'
import {iata} from './places.js'
// City codes and airport codes can differ. Explicit airport codes stay specific.
const metro={
 TYO:['HND','NRT'],OSA:['KIX','ITM'],BJS:['PEK','PKX'],SHA:['PVG','SHA'],BKK:['BKK','DMK'],
 CTU:['TFU','CTU'],SEL:['ICN','GMP'],PAR:['CDG','ORY'],LON:['LHR','LGW','STN'],
 NYC:['JFK','EWR','LGA'],ROM:['FCO','CIA'],YTO:['YYZ','YTZ'],SPK:['CTS','OKD']
}
const names={NNG:'吴圩',HAN:'内排',HND:'羽田',NRT:'成田',KIX:'关西',ITM:'伊丹',PEK:'首都',PKX:'大兴',PVG:'浦东',SHA:'虹桥',BKK:'素万那普',DMK:'廊曼',TFU:'天府',CTU:'双流',ICN:'仁川',GMP:'金浦',CDG:'戴高乐',ORY:'奥利',LHR:'希思罗',LGW:'盖特威克',JFK:'肯尼迪',EWR:'纽瓦克'}
export const airportLabel=code=>names[code]?names[code]+' '+code:code
export function airports(place){
 const code=iata(place)
 if(!/^[A-Z]{3}$/.test(code))return []
 if(place.toUpperCase()===code&&metro[code]?.includes(code))return [code]
 return metro[code]||[code]
}
export function pairs(t){
 const a=airports(t.fromCode||t.from),b=airports(t.toCode||t.to)
 return a.flatMap(x=>b.filter(y=>y!==x).map(y=>[x,y])).slice(0,4)
}
export const routeURL=(a,b)=>'https://www.flightconnections.com/flights-from-'+a.toLowerCase()+'-to-'+b.toLowerCase()
const transfers={SZX:'深圳',CAN:'广州',CSX:'长沙',PEK:'北京首都',PKX:'北京大兴',KMG:'昆明',PVG:'上海浦东',SHA:'上海虹桥',HKG:'香港',XMN:'厦门',CTU:'成都双流',TFU:'成都天府',KUL:'吉隆坡',SIN:'新加坡',BKK:'曼谷素万那普',DMK:'曼谷廊曼',ICN:'首尔仁川',HND:'东京羽田',NRT:'东京成田'}
export function flightTitle(title){
 return title.replace(/(\d{1,2}:\d\d)\+1\b/g,'次日 $1').replace(/\b([A-Z]{3})$/,(_,code)=>transfers[code]?transfers[code]+' ('+code+')':code)
}

// Route durations are structured values. Translate a place in isolation,
// never the flight numbers, times or another transfer on the same line.
const stopovers=new Map(Object.entries({
 Vientiane:'万象','Mae Sot':'美索',Hanoi:'河内',Chengdu:'成都',Kunming:'昆明',
 'Ho Chi Minh City':'胡志明市','Chiang Mai':'清迈',Phuket:'普吉岛',Macau:'澳门'
}).map(([name,cn])=>[name.toLowerCase(),cn]))
export function routeOptions(options){
 if(!Array.isArray(options))return []
 return options.flatMap(item=>{
  if(!Number.isInteger(item?.minutes)||item.minutes<=0||typeof item.via!=='string')return []
  const name=item.via.trim().replace(/\s+/g,' ')
  const cn=name&&!/[一-龥]/.test(name)?stopovers.get(name.toLowerCase())||town(name)?.zh:''
  const duration=Math.floor(item.minutes/60)+'时'+String(item.minutes%60).padStart(2,'0')+'分'
  return [{name,cn:cn||'',duration}]
 })
}
