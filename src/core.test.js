import test from 'node:test'
import assert from 'node:assert/strict'
import {days,plan,optimize,providers,cleanURL,length,total,directions} from './core.js'
import {cities} from './places.js'
const t={from:'上海',to:'东京',start:'2027-12-30',end:'2028-01-03',people:3,rooms:2}
test('跨年、全程总额、房晚及人次换算',()=>{
 assert.equal(days(t),5)
 assert.equal(total({price:400,unit:'night'},t),3200)
 assert.equal(total({price:500,unit:'person'},t),1500)
 assert.equal(total({price:800,unit:'all'},t),800)
})
test('逐日分组与路径距离',()=>{
 for(const c of cities){
 let a=plan(c.points,5)
 assert.equal(a.length,5)
 assert.equal(a.flat().length,c.points.length)
 assert.equal(new Set(a.flat()).size,c.points.length)
 for(const row of a){
 assert.ok(row.length<=3)
 assert.ok(length(optimize(row))<=length(row)+1e-7)
 assert.match(directions(row,c.name),/^https:\/\/www.google.com/)
 }
 }
})
test('外部链接与日期参数',()=>{
 assert.equal(cleanURL('javascript:alert(1)'),'')
 const p=providers(t)
 assert.ok(p.flat().every(v=>new URL(v.url).protocol==='https:'))
 assert.equal(new URL(p[2].find(v=>v.name==='Booking.com').url).searchParams.get('checkin'),t.start)
 assert.match(p[1].find(v=>v.name==='携程旅行').url,/sha-tyo/)
})
import {sameSearch,validAges,party,travelers} from './search.js'
import {combine,routeDay,upgrade} from './itinerary.js'
import {flightParams,parseFlights} from '../service/inventory.mjs'
import {activities,hotels,price} from '../service/extract.mjs'
test('儿童年龄、同价和分价、旧行程兼容',()=>{
 const fam={...t,childAges:[0,7,17]}
 assert.ok(validAges(fam))
 assert.equal(validAges({...fam,childAges:[null]}),false)
 assert.equal(validAges({...fam,childAges:[18]}),false)
 assert.equal(travelers(fam),6)
 assert.equal(total({price:20,unit:'person'},fam),120)
 assert.equal(total({price:20,unit:'adult'},fam),60)
 assert.equal(total({price:10,unit:'child'},fam),30)
 assert.equal(total({price:10,unit:'child'},t),0)
 assert.match(party(fam),/0 岁、7 岁、17 岁/)
 assert.ok(sameSearch(t,{...t,childAges:[]}))
 assert.ok(!sameSearch(fam,{...fam,childAges:[0,8,17]}))
 const g=providers(fam)
 assert.deepEqual(new URL(g[2].find(p=>p.name==='Booking.com').url).searchParams.getAll('age'),['0','7','17'])
 const p=flightParams(fam)
 assert.deepEqual([p.adults,p.children,p.infants_on_lap],[4,1,1])
 assert.deepEqual(parseFlights({best_flights:[{price:99,flights:[{departure_airport:{time:'2027-08-01 12:00'}}]}]},t),[])
})
test('去哪儿四类检索按目的地和日期生成，城市及关键词安全编码',()=>{
 const g=providers({...t,to:'大阪',keyword:'大阪城 & 天守阁'})
 const url=k=>new URL(g[k].find(s=>s.name==='去哪儿网').url)
 assert.equal(url(1).searchParams.get('searchReturnTime'),t.end)
 assert.equal(url(2).searchParams.get('city'),'大阪')
 assert.equal(url(3).searchParams.get('keyword'),'大阪城 & 天守阁')
 assert.equal(url(4).searchParams.get('keyword'),'大阪')
})
test('非内置目的地按坐标去重、分天、输出玩法及转场',()=>{
 const trip={...t,to:'大阪'}
 const pts=[{name:'大阪城',lat:34.68,lng:135.52},{name:'海游馆',lat:34.65,lng:135.43}]
 assert.equal(combine(trip,[...pts,...pts]).length,2)
 const zoo={name:'天王寺动物园',lat:34.65,lng:135.51}
 assert.equal(combine(trip,[zoo,{...zoo,name:'大阪市天王寺动物园',lat:34.6515}]).length,1)
 const steps=routeDay({...trip,stops:[pts]},0).steps
 assert.match(steps[1].activity,/水槽/)
 assert.ok(steps[1].transfer&&steps[1].km>0)
 const old={...trip,to:'曼谷',stops:plan(pts,5),edited:true}
 assert.equal(upgrade(old),old)
})
test('真实列表提取排除折前价和异常数值',()=>{
 assert.equal(price('免费取消'),null)
 assert.equal(price('HK$1,239.50').price,1239.5)
 assert.equal(activities('Osaka Castle Tickets\nOriginal price\nHK$100\nHK$90')[0].price,90)
 assert.equal(hotels('城市 · 100 个结果\n湖景酒店\n超值特惠\n¥314\n湖景酒店（4 星级酒店）的设施。')[0].title,'湖景酒店')
})

import {pairs} from './airports.js'
import {googleResult,evaluateCards,matchesDate} from '../service/flightCheck.mjs'
import {parseRoute} from '../service/routes.mjs'
import {resultPage} from '../service/verify.mjs'
test('城市同时匹配两座机场，机场单查不扩大范围',()=>{
 assert.deepEqual(pairs({...t,from:'南宁市',to:'东京'}),[['NNG','HND'],['NNG','NRT']])
 assert.deepEqual(pairs({...t,from:'nng',to:'NRT'}),[['NNG','NRT']])
 assert.deepEqual(pairs({...t,to:'未知目的地'}),[])
})
test('误读不同日期、机场或人数的机票时拒绝报价',()=>{
 const trip={...t,from:'南宁',people:2}
 const fields=['南宁 NNG','东京 HND','12月30日周四','1月3日周一'].map(value=>({value,label:''}))
 const body='往返\n2\n经济舱\n08:30\n16:35\n测试航空 7 小时 NNG–HND 经停 1 次\n¥1,234'
 const read=(input=fields,s=body)=>googleResult(trip,input,s).rows
 assert.equal(read()[0].price,1234)
 assert.equal(read(fields,body.replace('往返\n2','往返\n1')).length,0)
 assert.equal(read(fields,body.replace('NNG–HND','NNG–KIX')).length,0)
 assert.equal(read([...fields.slice(0,3),{value:'1月4日'}]).length,0)
 assert.equal(matchesDate('2026-12-30','2027-12-30'),false)
 assert.equal(matchesDate('12月31日','2027-12-03'),false)
 assert.equal(evaluateCards(trip,'HND NNG 2027-12-30 2028-01-03 往返 2 成人',[]).status,'平台航线方向不符')
})
test('直飞与中转只返回对应方向的参考时长，不能当作机票',()=>{
 const s='NNG\nHND\nflights from NNG to HND\nvia Guangzhou\n 5h 05\nvia Shanghai\n 6h 20'
 assert.deepEqual(parseRoute(s,'NNG','HND').options[0],{via:'广州',minutes:305})
 assert.equal(parseRoute(s,'HND','NNG'),undefined)
 const direct='Direct flights from Nanning to Guangzhou\nNNG\nCAN\nFlight time 1 hour and 25 minutes\nNNG to CAN'
 assert.equal(parseRoute(direct,'NNG','CAN').options[0].minutes,85)
})
test('原站验证只允许回到同一平台航班页后读取',()=>{
 const src='https://www.trip.com/flights/showfarefirst'
 assert.ok(resultPage(src+'?test=ok',src))
 for(const u of ['https://verify.trip.com/flights/test','https://www.trip.com/account','https://www.trip.com/flights/payment','https://www.trip.com/hotels/'])assert.ok(!resultPage(u,src))
})

import {sellerPrices} from '../service/hotelPrices.mjs'
import {scheduleSummary} from '../service/routes.mjs'
import {flightTitle} from './airports.js'
test('酒店按实际商家归属并排除房型、其他酒店与重复推广',()=>{
 const result=sellerPrices({title:'测试酒店'},[
  {text:'Booking.com\n¥303\n获取价格',ad:true},
  {text:'经济四人间 - 带共用浴室\n¥220\n访问网站',ad:true},
  {text:'Booking.com\n,\n¥306\n获取价格',ad:false},
  {text:'Agoda\n¥289\n访问网站',ad:false},
  {text:'其他酒店\n¥210\nAgoda\n访问Agoda的网站',ad:true},
  {text:'测试酒店\n官方网站\n¥425\n访问网站',ad:false}
 ])
 assert.deepEqual(result.map(q=>[q.seller,q.price]),[['Booking.com',306],['Agoda',289],['酒店官网',425]])
 assert.equal(result[0].via,'Google 酒店')
})
test('时刻表核对指定年月和日期，能识别次日到达与中转',()=>{
 const services=[{number:'XX 123',days:[1,7,21,25]}]
 assert.ok(scheduleSummary('2027-01',services,'2027-01-25',true).matched)
 assert.ok(!scheduleSummary('2026-12',services,'2027-01-25',false).matched)
 assert.deepEqual(scheduleSummary('2027-01',services,'2027-01-24',true).nearby,[25,21,7])
 assert.equal(flightTitle('20:10 – 01:10+1 经停 SZX'),'20:10 – 次日 01:10 经停 深圳 (SZX)')
})
test('往返报价与单程报价不能互换，全员税价必须来自页面标注',()=>{
 const trip={...t,from:'南宁',to:'河内',people:2,childAges:[9]}
 const fields=['南宁 NNG','河内 HAN','12月30日周四','1月3日周一'].map(value=>({value,label:''}))
 const body='往返\n3\n价格包含所需税费和 3 名乘客的费用。\n08:30\n16:35\n测试航空 7 小时 NNG–HAN 经停 1 次\n¥1,234'
 assert.equal(googleResult(trip,fields,body).rows[0].basis,'3 人往返含税价')
 assert.equal(googleResult(trip,fields,body,'单程').rows.length,0)
})

import {iata} from './places.js'
import {findCities,nearbyAirports,town} from './geography.js'
import {criteria} from './search.js'
test('全球城市地名、重音、简繁体、同名城市和周边机场',()=>{
 for(const [place,code] of Object.entries({'维也纳':'VIE','維也納':'VIE','奥斯陆':'OSL','清莱':'CEI','福州市':'FOC',Edinburgh:'EDI','西雅图':'SEA','胡志明市':'SGN','里昂':'LYS','brU':'BRU'}))assert.equal(iata(place),code)
 assert.equal(town('Reykjavík').lat,town('Reykjavik').lat)
 assert.ok(nearbyAirports('布鲁塞尔').some(a=>a.code==='CRL'&&a.km>0))
 assert.equal(town('San Jose'),null)
 assert.ok(findCities('San Jose').some(c=>c.value.includes('哥斯达黎加')))
 assert.equal(iata('随便一个地方'),'')
})
test('独立指定机场只影响机票和航线，保留目的地及家庭条件',()=>{
 const v={...t,from:'维也纳',to:'布鲁塞尔',toCode:'CRL',childAges:[5,10]}
 const base={...v,toCode:undefined},q=providers(v),prior=providers(base)
 assert.equal(criteria(v).toCode,'CRL')
 assert.equal(criteria({...v,toCode:'???'}).toCode,undefined)
 assert.ok(!sameSearch(base,v))
 assert.deepEqual(pairs(v),[['VIE','CRL']])
 assert.deepEqual(pairs(base),[['VIE','BRU']])
 assert.notDeepEqual(q[1],prior[1])
 assert.deepEqual(q.slice(2),prior.slice(2))
 assert.equal(new URL(q[1][0].url).searchParams.get('toCode'),'CRL')
 assert.equal(new URL(q[2][1].url).searchParams.get('ss'),'布鲁塞尔')
 assert.deepEqual(new URL(q[2][1].url).searchParams.getAll('age'),['5','10'])
})

import {restaurantArea,restaurantRows,dinner,withMeals,details} from './meals.js'
import {readFileSync} from 'node:fs'
const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
function restaurants(name){
 const area=restaurantArea(name,json('./dining-index.json').locations)
 const tiles={}
 for(const {file} of area.areas)tiles[file]??=json('./dining/'+file+'.json')
 return restaurantRows(area,tiles)
}
test('米其林按目的地和城市中心匹配，同城与周边分开，评级可核对',()=>{
 for(const [name,location] of [['维也纳','Vienna, Austria'],['东京','Tokyo, Japan'],['广州','Guangzhou, Chinese Mainland'],['伦敦','London, United Kingdom'],['布鲁塞尔','Brussels, Belgium']]){
  const rows=restaurants(name)
  assert.ok(rows.some(r=>r.local&&r.location===location&&r.tier>0))
  assert.ok(rows.every(r=>r.local?r.location===location:r.km<=25))
  assert.ok(rows.every(r=>new URL(r.url).hostname==='guide.michelin.com'))
 }
 assert.deepEqual(restaurants('无此目的地XYZ'),[])
 assert.ok(!restaurants('奥克兰').some(r=>r.location.includes('USA')))
})
test('餐厅随行程保存和重排，路线显示用餐说明及指南链接',()=>{
 const r=restaurants('里昂')[0],p=dinner(r,'2026-12-02')
 const stops=withMeals([[{name:'艺术馆'}]],[[p]])
 const {steps}=routeDay({...t,to:'里昂',stops},0)
 assert.equal(steps.length,2)
 assert.ok(steps[1].activity.includes(details(r)))
 assert.equal(steps[1].source[1],r.url)
 assert.ok(steps[1].activity.includes('未代订'))
})

import {checkStay,hotelRows} from '../service/directHotels.mjs'
import {glossary,sourceLanguage} from './language.js'
import {platforms,providerAccount} from './platforms.js'
test('酒店对比过滤异常低价、不同入住人数、错误城市或日期',()=>{
 const trip={...t,people:2,rooms:1,childAges:[9]}
 const links=['Halalbooking.com\n¥2\n4 位房客','Agoda\n¥1,600\n4 位房客','Trip.com\n¥1,300\n2 位成人和1位儿童','Booking.com\n¥1,870\n3 位房客','携程\n¥1,23'].map(text=>({text:text+'\n获取价格'}))
 assert.deepEqual(sellerPrices({title:'测试',price:1600},links,trip).map(r=>r.seller),['Trip.com','Booking.com'])
 const header='东京 12月30日 - 1月3日 1间, 2成人, 1儿童'
 assert.equal(checkStay(trip,header),'')
 assert.ok(checkStay(trip,header.replace('东京','上海')))
 assert.ok(checkStay(trip,header.replace('1儿童','0儿童')))
 assert.ok(checkStay(trip,header.replace('1月3日','1月4日')))
 assert.equal(hotelRows(trip,[{title:'住宿名称',values:['¥2'],basis:'每晚'}]).length,0)
 assert.equal(hotelRows(trip,[{title:'住宿名称',values:['¥828'],basis:'每晚'}])[0].unit,'night')
})
test('酒店参数、平台登录分组和翻译中英文原文',()=>{
 const groups=providers({...t,to:'曼谷',childAges:[9]})
 const urls=Object.fromEntries(groups[2].map(p=>[p.name,new URL(p.url)]))
 assert.equal(urls['携程旅行'].searchParams.get('city'),'359')
 assert.equal(urls['Trip.com'].searchParams.get('childages'),'9')
 assert.equal(urls['美团'].searchParams.get('checkIn'),t.start)
 assert.equal(urls['去哪儿网'].searchParams.get('city'),'曼谷')
 assert.equal(new Set(platforms.map(p=>p.id)).size,platforms.length)
 for(const p of groups.flat().filter(v=>!['FlightConnections','12Go','维基导游'].includes(v.name)))assert.ok(providerAccount(p.name),p.name)
 assert.equal(glossary('Bangkok Grand Palace and Emerald Buddha – Guided Walking Tour'),'曼谷大皇宫与玉佛寺 – 步行导览')
 assert.equal(sourceLanguage('สวัสดี'),'th')
 assert.equal(providerAccount('Google 酒店').id,providerAccount('Google Flights').id)
})

import {matchesPanel} from '../service/hotelPrices.mjs'
test('酒店两种价格面板均须匹配酒店与人数，类似酒店不可冒充原酒店',()=>{
 const stay={people:2,childAges:[9]},hotel={title:'Red Door Heritage Hotel'}
 for(const title of ['返回酒店列表\n曼谷\n拍那空县\nRed Door Heritage Hotel\n概览价格','Red Door Heritage Hotel\n返回到展示所有结果的列表']){
  const body=title+'\n退房\n3\n每晚总价格\n所有选项\n类似酒店\n另一家'
  assert.equal(matchesPanel(body,hotel,stay),true)
  assert.equal(matchesPanel(body,{title:'另一家'},stay),false)
  assert.equal(matchesPanel(body,hotel,{people:4}),false)
 }
})

import {timetable,matchFares,identifyLeg} from './airPrice.js'
import {tableFares} from '../service/airPrice.mjs'
import {tourRows,packages,packageSources} from '../service/packages.mjs'
test('时刻表按方向校验，单程参考价不跨航班、不挪用中转组合或未知币种',()=>{
 const trip={...t,from:'南宁',to:'曼谷'}
 const out=timetable(trip),back=timetable(trip,true)
 assert.match(back.url,/bangkok\/nanning\?date=2028-01-03/)
 const row=['Example','9C6465','Economy','12:50','14:15','HK$1,002.35']
 const data={heading:'Flights from Nanning (NNG) to Bangkok (BKK)',rows:[row,[...row.slice(0,5),'$5'],['Test','MU607-CZ220','Economy','09:30','16:20','CNY234'],['Test','GX8907','Economy','09:30','16:20','$5']]}
 assert.deepEqual(tableFares(back,data),[])
 const refs=tableFares(out,data)
 assert.equal(refs.length,2)
 const f={number:'9C 6465',depart:'12:55',arrive:'14:15'}
 const schedule={matched:true,iso:trip.start}
 const match=(items,ref=refs)=>matchFares(f,{schedule},'去程','NNG','BKK',items,ref)
 assert.equal(match([])[0].price,1002.35)
 assert.equal(match([])[0].scope,'flight')
 assert.equal(matchFares(f,{schedule},'返程','BKK','NNG',[],refs).length,0)
 const priced={...identifyLeg('9C 6465 12:55 14:15 NNG–BKK 直飞',trip.start),price:550,currency:'CNY'}
 assert.equal(match([priced],[]).length,1)
 for(const bad of [{date:trip.end},{number:'9C6466'},{depart:'12:50'},{legLabel:'返程'},{from:'DMK'}])assert.equal(match([{...priced,...bad}],[]).length,0)
 assert.deepEqual(identifyLeg('9C6465 12:55 14:15 NNG–BKK 中转',trip.start),{})
})
test('旅行套餐按出发地、目的地过滤，已减金额不重复抵扣',()=>{
 const trip={...t,from:'南宁',to:'曼谷'}
 const card={id:'54321',place:'南宁出发',title:'泰国曼谷6日5晚跟团游',tag:'跟团游',subtitle:'中文导游',raw:'￥2,800起',deal:'已减 ¥200'}
 assert.match(packageSources(trip)[0].url,/sc380/)
 const rows=tourRows(trip,[card,{...card,place:'北京出发'},{...card,title:'东京跟团游'}])
 assert.equal(rows.length,1)
 assert.equal(rows[0].price,2800)
 assert.equal(rows[0].discount,'已减 ¥200')
 const bundle=packages({kind:3},{rows:['门票','单人门票','曼谷联票','Bangkok Day Trip'].map(title=>({title,price:100,currency:'CNY'}))})
 assert.equal(bundle.rows.length,2)
 const [deal]=activities('Grand Palace Guided Walking Tour\nfrom\nOriginal price\nHK$300\nHK$235')
 assert.equal(deal.price,235)
 assert.equal(deal.discount,'原价 300 HKD')
})
