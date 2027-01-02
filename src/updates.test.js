import test from 'node:test'
import assert from 'node:assert/strict'
import {directRows} from '../service/directAir.mjs'
import {locate} from '../service/media.mjs'
import {officialJobs,airlines} from './official.js'
import {saveOffer,budget} from './budget.js'
import {regroup} from './itinerary.js'
import {metric,ranked,highlights} from './media.js'

const trip={from:'南宁',to:'曼谷',start:'2027-01-24',end:'2027-01-31',people:2,childAges:[9],rooms:1,offers:[]}
test('官网只接受当日同航线、同航司、单成人价，次日到达可识别',()=>{
 const job={source:'GX',a:'BKK',b:'NNG',date:trip.end}
 const card={...job,number:'GX8908',adult:true,depart:'21:30',arrive:'+100:40',amount:'¥670',tax:'不含税'}
 const rows=directRows(job,[card,{...card,b:'PVG'},{...card,adult:false},{...card,number:'CA1234'},{...card,date:trip.start}])
 assert.equal(rows.length,1)
 assert.deepEqual([rows[0].name,rows[0].price,rows[0].basis,rows[0].arrive,rows[0].nextDay],['北部湾航空官网',670,'成人单程未税起价','00:40',true])
})
test('其他行程也按日期、承运航司生成双向查询',()=>{
 const other={...trip,from:'上海',to:'东京',flightRoutes:[{a:'PVG',b:'NRT',out:{schedule:{services:[{number:'9C 1234'},{number:'JL 123'}]}}}]}
 assert.ok(airlines(other).includes('JL'))
 assert.ok(officialJobs(other).some(j=>j.source==='9C'&&j.a==='PVG'&&j.b==='NRT'))
 assert.equal(officialJobs(other).filter(j=>j.source==='ly').length,2)
 assert.ok(officialJobs(other).some(j=>j.source==='ume'))
})
test('费用优先已选，酒店更换后不重复累计，往返两个单程保留，缺价不作零',()=>{
 const rates={CNY:1,USD:0.14}
 const q={price:100,currency:'CNY',at:Date.now(),unit:'all',kind:1,basis:'3 人往返含税价'}
 const t={...trip,market:{1:{A:[q,{...q,price:2,unit:'adult'}]},2:{B:[{...q,kind:2,unit:'night',currency:'USD',price:14,detail:'3 位房客'}]}},costs:{餐饮:0,市内交通:55}}
 assert.equal(budget(trip,rates).amount,null)
 assert.equal(budget(t,rates).amount,855)
 assert.deepEqual(budget(t,rates).missing,['景点门票','其他'])
 const item={id:'1',kind:2,price:200,unit:'night',selected:true}
 t.offers=saveOffer([item],{...item,id:'2',price:300})
 assert.equal(budget(t,rates).amount,2255)
 assert.equal(t.offers[0].selected,false)
 const flight={kind:1,unit:'adult',direction:'去程',price:200,selected:true,id:'3'}
 t.offers=saveOffer(saveOffer(t.offers,flight),{...flight,direction:'返程',id:'4',price:670})
 assert.equal(budget(t,rates).amount,4765)
 t.offers=saveOffer(t.offers,{...flight,unit:'all',direction:'',id:'5',price:3000})
 assert.equal(budget(t,rates).amount,5155)
 assert.equal(budget({...trip,market:{1:{A:[{...q,at:0}]}}},rates).amount,null)
})
test('改变上限立即调整选中日期，不丢手动地点和已排用餐',()=>{
 let t={...trip,stops:Array.from({length:8},(_,i)=>i===2?[{name:'自选'},{name:'餐厅',meal:true}]:[])}
 for(const n of [2,5,3]){
  t={...t,...regroup(t,n,2)}
  assert.equal(t.stops[2].length,n+1)
  assert.equal(t.stops[2].at(-1).name,'餐厅')
  assert.ok(t.stops.flat().some(p=>p.name==='自选'))
  assert.ok(t.stops.every(d=>d.filter(p=>!p.meal).length<=n))
 }
})
test('酒店同名、同城才落点，地图视口中心不当作酒店',()=>{
 const job={city:'曼谷',title:'LOST INN BKK'}
 const url='https://www.google.com/maps/place/LOST+INN+BKK/data=!3d13.7681619!4d100.5024523'
 assert.equal(locate(job,job.title,url).length,1)
 assert.equal(locate(job,'Other',url).length,0)
 assert.equal(locate(job,job.title,url.replace('13.76','33.76')).length,0)
 assert.equal(locate(job,job.title,'/@13.76816,100.5024523').length,0)
})
test('只按原作品播放或点赞排序，拒绝搜索页、粉丝数和重复作品',()=>{
 const a={url:'https://www.douyin.com/video/123',title:'曼谷攻略',views:100,likes:3}
 const b={url:'https://www.instagram.com/reel/example/',title:'东京美食',views:50,likes:9}
 const data=[a,b,a,{...a,url:'https://www.douyin.com/search/曼谷',views:1500}]
 assert.deepEqual(ranked(data),[a,b])
 assert.deepEqual(ranked(data,'likes'),[b,a])
 assert.equal(metric('1.3万'),13000)
 assert.equal(metric('粉丝23万'),null)
 assert.ok(highlights({...a,description:'机场到市区的交通。地铁站换乘。'}).includes('交通'))
})

import {routeOptions} from './airports.js'
import {usableTranslation,rendered} from './language.js'
test('廊曼中转逐项匹配地名，时间不进入翻译，也不挪用返程时长',()=>{
 const stops=['Vientiane','河内','Mae Sot']
 const route=durations=>routeOptions(stops.map((via,i)=>({via,minutes:durations[i]})))
 const out=route([165,180,185])
 assert.deepEqual(out.map(q=>q.cn||q.name),['万象','河内','美索'])
 assert.deepEqual(out.map(q=>q.duration),['2时45分','3时00分','3时05分'])
 assert.deepEqual(route([160,185,185]).map(q=>q.duration),['2时40分','3时05分','3时05分'])
 assert.equal(routeOptions([{via:'',minutes:80}])[0].duration,'1时20分')
 assert.deepEqual(routeOptions([{via:'Tokyo',minutes:NaN},null]),[])
})
test('异常翻译及老缓存不能覆盖正常的航司名和城市名',()=>{
 const name='Spring Airlines'
 assert.equal(usableTranslation(name,'春秋航空'),true)
 for(const bad of ['<unk>号','&lt;unk&gt;乱码','5号5号5号5号5号','乱码�','[UNK]错误']){
  assert.equal(usableTranslation(name,bad),false)
 }
 const store=new Map([['wg.zh.'+name,'春运航空公司'],['wg.zh.Old town','<unk>5号']])
 const old=globalThis.sessionStorage
 try{
  globalThis.sessionStorage={getItem:k=>store.get(k),removeItem:k=>store.delete(k)}
  assert.equal(rendered(name),'春秋航空')
  assert.equal(rendered('Old town'),'Old town')
  assert.equal(store.has('wg.zh.Old town'),false)
 }finally{if(old)globalThis.sessionStorage=old;else delete globalThis.sessionStorage}
})

import {stayCost,total} from './core.js'
import {familyFare} from './familyFare.js'
import {menuPrice,pinGroups} from './mealPrices.js'
test('旧版展示价按间夜暂估，确认的全程或预约总价不重复乘房间与晚数',()=>{
 const q={kind:2,price:193,selected:true,unit:'all',sourceAt:1,memo:'平台展示价 · 计价待核对 · 请核对'}
 const t={...trip,offers:[q,{kind:1,price:200,unit:'adult',selected:true,direction:'去程'},{kind:3,price:345,unit:'all',selected:true}]}
 assert.deepEqual(stayCost(q,t),{rooms:1,nights:7,nightly:true,estimate:true,amount:1351,perNight:193})
 assert.equal(budget(t,{}).amount,2296)
 assert.equal(budget(t,{}).lines[0].known,600)
 assert.equal(budget(t,{}).lines[0].value,undefined)
 assert.ok(budget(t,{}).missing.includes('返程机票'))
 assert.equal(total({...q,confirmedUnit:true},t),193)
 assert.equal(total({...q,booked:true},t),193)
 const other={...trip,to:'东京',rooms:2,start:'2027-02-27',end:'2027-03-02'}
 assert.equal(total({...q,unit:'night',confirmedUnit:true},other),1158)
 const all=stayCost({...q,memo:'3 晚展示总价',price:1200},other)
 assert.deepEqual([all.amount,all.perNight,all.estimate],[1200,200,false])
})
test('多人和不同年龄儿童逐名报价，零价有效，已选独立儿童票不重复叠加',()=>{
 const t={...trip,people:3,childAges:[0,8,14]}
 const q={kind:1,unit:'adult',selected:true,direction:'去程',price:400,childPrices:[0,250,null]}
 assert.equal(total(q,t),1850)
 assert.equal(familyFare(q,t).estimated,true)
 t.offers=[q,{kind:1,unit:'child',selected:true,direction:'去程',price:140}]
 assert.equal(budget(t,{}).amount,1620)
 assert.equal(total({...q,direction:'返程'},t),1850)
 assert.equal(total({...q,unit:'all',price:2200},t),2200)
 assert.equal(total(q,{...trip,childAges:[]}),800)
})
test('仅同一指南条目引用菜单，地图优先保留有价格或选中的餐厅',()=>{
 const r={url:'https://guide.michelin.com/en/ile-de-france/paris/restaurant/septime',level:3,tier:1,x:20,y:25}
 const another={...r,url:r.url.replace('paris','other'),level:1}
 assert.equal(menuPrice(another),null)
 const points=[another,r]
 assert.match(pinGroups(points,p=>p)[0].text,/€85/)
 assert.match(pinGroups(points,p=>p,another.url)[0].text,/经济/)
})
test('航司人数按年龄校验，税费仅与相符的票面价合并',()=>{
 const job={source:'GX',a:'ABC',b:'DEF',date:trip.end,people:2,childAges:[1,2,11,12]}
 const card={...job,party:[3,2,1],number:'GX123',depart:'19:30',arrive:'23:40',amount:'¥220',tax:'不含税',details:[{fare:220,tax:45,total:265}]}
 const [result]=directRows(job,[card])
 assert.equal(result.price,265)
 assert.equal(result.adultTax,45)
 assert.equal(result.partyChecked,true)
 assert.equal(directRows(job,[{...card,party:[2,3,1]}]).length,0)
 assert.equal(directRows(job,[{...card,amount:'¥230'}])[0].price,230)
})
import {hotelRows} from '../service/directHotels.mjs'
test('同一酒店同时展示两种价时优先全程价，不用卡片中首个数字替代',()=>{
 const card={title:'酒店',basis:'每间每晚及总价',values:['¥193 / 晚','总价：¥1,420']}
 const [full]=hotelRows(trip,[card])
 assert.equal(stayCost(full,trip).amount,1420)
 assert.equal(stayCost(full,trip).perNight,1420/7)
 const [night]=hotelRows(trip,[{...card,values:['每间每晚 ¥193']}])
 assert.equal(stayCost(night,trip).amount,1351)
 assert.equal(stayCost(night,trip).estimate,false)
})

import {accountAction} from './platforms.js'
import {blocked} from '../service/sources.mjs'
test('真实登录墙和验证分别处理，目的地、日期、登录优惠和已关闭状态不触发重复登录',()=>{
 const base='https://www.trip.com/hotels/'
 assert.equal(accountAction(blocked(base,'请完成验证',200)),'去验证')
 assert.equal(accountAction(blocked(base+'login','',200)),'去登录')
 assert.equal(accountAction(blocked(base,'',401)),'去登录')
 for(const s of [blocked(base+'?return=/login','登录享优惠',200),'已关闭验证窗口','目的地未匹配','需确认入住和退房日期','已从原站回读','等待原站验证后返回搜索页','查询超时'])assert.equal(accountAction(s),'')
})

import {rentalRows,checkStay} from '../service/directHotels.mjs'
import {listingPrice,hotels,flightRows} from '../service/extract.mjs'
import {sellerPrices} from '../service/hotelPrices.mjs'
test('按原站标出的外币解析酒店、商家与机票，不把新元当美元或人民币',()=>{
 assert.deepEqual(listingPrice('SGD 143'),{price:143,currency:'SGD'})
 assert.deepEqual(listingPrice('$1,234.56 SGD'),{price:1234.56,currency:'SGD'})
 assert.equal(listingPrice('$120'),null)
 const hotel=hotels('城市 · 15,000 个结果\n湖景酒店\nSGD 143\n湖景酒店（4 星级酒店）的设施。')[0]
 assert.equal(hotel.currency,'SGD')
 const result=sellerPrices(hotel,[{text:'Booking.com\nSGD 122\n获取价格'},{text:'Agoda\n¥200\n访问网站'}])
 assert.deepEqual(result.map(r=>[r.seller,r.currency,r.price]),[['Booking.com','SGD',122]])
 assert.equal(flightRows('17:30\n21:10\n航空公司\n直飞\nSGD 290')[0].currency,'SGD')
})
test('房源识别同月缩写、客人数量与折后全程价，排除原价、分期和错误晚数',()=>{
 const t={...trip,to:'吉隆坡'}
 const header='Kuala Lumpur的房源 1月24日至31日 3 位客人'
 assert.equal(checkStay(t,header),'')
 assert.ok(checkStay(t,header.replace('31日','30日')))
 assert.ok(checkStay(t,header.replace('3 位','2 位')))
 const card={title:'公寓',path:'/rooms/123',text:'$652 SGD\n$510 SGD\n$510 SGD / 7 晚, 原价 $652 SGD\n今日先付 $0'}
 const rows=rentalRows(t,[card,card])
 assert.equal(rows.length,1)
 assert.equal(rows[0].price,510)
 assert.equal(rows[0].unit,'all')
 assert.equal(rows[0].currency,'SGD')
 assert.match(rows[0].url,/check_out=2027-01-31/)
 assert.equal(rentalRows({...t,rooms:2},[card]).length,0)
 assert.equal(rentalRows(t,[{...card,text:card.text.replace('7 晚','8 晚')}]).length,0)
})
