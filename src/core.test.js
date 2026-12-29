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
