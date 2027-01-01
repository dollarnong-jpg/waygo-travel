import {dist,hasPos} from './core.js'
import {city,iata} from './places.js'
import {town,airportInfo} from './geography.js'

const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.\s’'-]/g,'')
export function restaurantArea(to,locations,anchor){
 const place=city(to),geo=town(to,iata(to))
 const center=place?.points[0]||geo||anchor
 const names=new Set([to,place?.en,geo?.en,!geo&&!place?airportInfo(iata(to))?.name:''].filter(Boolean).map(key))
 const candidates=[]
 const alternatives={'Frankfurt am Main':'Frankfurt on the Main',Koeln:'Cologne',Koln:'Cologne',Munchen:'Munich',Firenze:'Florence',Milano:'Milan',Venezia:'Venice',Wien:'Vienna'}
 if(Object.hasOwn(alternatives,geo?.en))names.add(key(alternatives[geo.en]))
 for(const [location,lat,lng,file] of locations){
  const local=names.has(key(location.split(',')[0]))
  const km=hasPos(center)?dist(center,{lat,lng}):null
  if(local&&(km===null||km<90)||km!==null&&km<35)candidates.push({location,file,local,km})
 }
 if(!center&&candidates.length>1)return {areas:[]}
 return {areas:candidates,center}
}
export const award=tier=>tier>0?'米其林'+['','一','二','三'][tier]+'星':tier===0?'必比登推介':'米其林入选'
const translate={'Southern Thai':'泰南菜','German':'德国菜','Modern French':'现代法国菜','Farm to table':'农场直供','Modern European':'现代欧洲菜','Classic French':'经典法国菜','Creative French':'创意法国菜','Italian Contemporary':'现代意大利菜','Modern British':'现代英国菜','Japanese Contemporary':'现代日本菜','Japanese French':'日法融合菜','Innovative':'创新菜','European Contemporary':'现代欧洲菜','Thai contemporary':'现代泰国菜','Vietnamese Contemporary':'现代越南菜','Dim Sum':'点心','Taiwanese':'台湾菜','Teochew':'潮州菜','Shanghainese':'上海菜','Hunanese':'湘菜','Cantonese Roast Meats':'粤式烧味','French':'法国菜','Italian':'意大利菜','Modern Cuisine':'现代菜','Japanese':'日本菜','Creative':'创意菜','Contemporary':'当代菜','Sushi':'寿司','Vietnamese':'越南菜','Thai':'泰国菜','Chinese':'中国菜','Cantonese':'粤菜','Sichuan':'川菜','Seafood':'海鲜','European':'欧洲菜','Spanish':'西班牙菜','Street Food':'街头小吃','Indian':'印度菜','Korean':'韩国菜','Vegetarian':'素食','Mediterranean Cuisine':'地中海菜','Austrian':'奥地利菜','Belgian':'比利时菜','French Contemporary':'现代法国菜','Regional Cuisine':'地方菜','Traditional Cuisine':'传统菜','Noodles':'面食','Ramen':'拉面','Barbecue':'烧烤','International':'国际菜','Seasonal Cuisine':'时令菜','Fusion':'融合菜'}
export const cuisineName=s=>s.split(', ').map(v=>Object.hasOwn(translate,v)?translate[v]:v).join(' / ')
export function restaurantRows({areas,center},tiles){
 const list=[]
 for(const {location,local,file} of areas){
  for(const [name,tier,cuisine,level,lat,lng,address,path,green] of tiles[file]?.[location]||[]){
   const km=hasPos(center)?dist(center,{lat,lng}):null
   if(!local&&(km===null||km>25))continue
   if(local&&km!==null&&km>100)continue
   list.push({name,tier,cuisine,level,lat,lng,address,url:'https://guide.michelin.com'+path,green,location,local,km})
  }
 }
 return list.sort((a,b)=>Number(b.local)-Number(a.local)||b.tier-a.tier||a.km-b.km||a.name.localeCompare(b.name))
}
export const details=r=>[award(r.tier),r.green?'绿星':'',cuisineName(r.cuisine),r.level?'$'.repeat(r.level):''].filter(Boolean).join(' · ')
export function withMeals(days,previous){
 return days.map((points,i)=>[...points,...previous[i].filter(p=>p.meal)])
}
export function dinner(r,date){
 return {name:r.name,lat:r.lat,lng:r.lng,url:r.url,source:'米其林指南',meal:true,info:details(r)+' · '+r.address,guideDate:date}
}
