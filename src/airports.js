import {iata} from './places.js'
// City codes and airport codes can differ. Explicit airport codes stay specific.
const metro={
 TYO:['HND','NRT'],OSA:['KIX','ITM'],BJS:['PEK','PKX'],SHA:['PVG','SHA'],BKK:['BKK','DMK'],
 CTU:['TFU','CTU'],SEL:['ICN','GMP'],PAR:['CDG','ORY'],LON:['LHR','LGW','STN'],
 NYC:['JFK','EWR','LGA'],ROM:['FCO','CIA'],YTO:['YYZ','YTZ'],SPK:['CTS','OKD']
}
const names={NNG:'吴圩',HND:'羽田',NRT:'成田',KIX:'关西',ITM:'伊丹',PEK:'首都',PKX:'大兴',PVG:'浦东',SHA:'虹桥',BKK:'素万那普',DMK:'廊曼',TFU:'天府',CTU:'双流',ICN:'仁川',GMP:'金浦',CDG:'戴高乐',ORY:'奥利',LHR:'希思罗',LGW:'盖特威克',JFK:'肯尼迪',EWR:'纽瓦克'}
export const airportLabel=code=>names[code]?names[code]+' '+code:code
export function airports(place){
 const code=iata(place)
 if(!/^[A-Z]{3}$/.test(code))return []
 if(place.toUpperCase()===code&&metro[code]?.includes(code))return [code]
 return metro[code]||[code]
}
export function pairs(t){
 const a=airports(t.from),b=airports(t.to)
 return a.flatMap(x=>b.filter(y=>y!==x).map(y=>[x,y])).slice(0,4)
}
export const routeURL=(a,b)=>'https://www.flightconnections.com/flights-from-'+a.toLowerCase()+'-to-'+b.toLowerCase()
