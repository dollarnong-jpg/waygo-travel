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
 assert.equal(budget(t,rates).amount,3895)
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
