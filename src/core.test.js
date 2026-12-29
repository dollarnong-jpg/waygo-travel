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
 assert.equal(new URL(p[2][0].url).searchParams.get('checkin'),t.start)
 assert.match(p[1][1].url,/sha-tyo/)
})
