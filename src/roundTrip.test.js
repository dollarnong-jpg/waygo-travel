import test from 'node:test'
import assert from 'node:assert/strict'
import {budget,saveOffer} from './budget.js'

const now=Date.now()
const trip={from:'上海',to:'东京',people:2,childAges:[4,10],start:'2027-04-20',end:'2027-04-25',rooms:1}
const out={kind:1,direction:'去程',date:trip.start,from:'PVG',to:'NRT',name:'航司',directSource:'9C',number:'9C123',price:500,unit:'adult',currency:'CNY',basis:'成人单程含税起价',at:now}
const back={...out,from:'NRT',to:'PVG',date:trip.end,direction:'返程',number:'9C124',price:700}
const full={name:'平台',at:now,unit:'all',currency:'CNY',price:4200,basis:'4 人往返含税价'}
const picked=(q,id)=>({...q,id,selected:true})
function check(offers,rows){
 return budget({...trip,offers,market:{1:{A:rows}}},{CNY:1,USD:0.15},now)
}
test('同机场双向航班按全员比较，保留已选去程，回程不能直接加整套往返',()=>{
 const t=check([picked(out,1)],[back,{...back,price:50,from:'HND'},full])
 assert.equal(t.amount,4800)
 assert.deepEqual(t.lines[0].auto.map(q=>q.number),['9C124'])
 assert.deepEqual(t.lines[0].legs.map(l=>l.value),[2000,2800])
 assert.equal(check([],[back,out,full]).amount,4200)
 assert.equal(check([],[back,out]).amount,4800)
})
test('先选返程，仍能匹配去程，整团含税价按汇率只折算一次',()=>{
 const fare={...out,price:240,unit:'all',currency:'USD',partyBasis:'4 人单程含税价'}
 const summary=check([picked(back,2)],[fare,{...fare,price:2,partyBasis:'1 人单程含税价'}])
 assert.equal(summary.amount,4400)
 assert.equal(summary.lines[0].auto[0].original,240)
 assert.equal(summary.lines[0].legs[0].automatic,true)
})
test('报价过期、错误日期、错误航线、历史或时刻表票价不能补足往返',()=>{
 const rows=[{at:now-1800001},{date:trip.start},{from:'TPE'},{scope:'flight'},{history:true},{basis:'历史展示价，未复核'}].map(v=>({...back,...v}))
 const t=check([picked(out,1)],[...rows,full])
 assert.equal(t.lines[0].pending,'返程')
 assert.equal(t.lines[0].value,undefined)
 assert.equal(t.lines[0].known,2000)
 assert.ok(t.missing.includes('返程机票'))
})
test('自动匹配后手动更换，去程、返程、整套往返互斥且不叠加',()=>{
 const first=[picked(out,1)]
 const next=saveOffer(first,picked({...back,price:800},2))
 assert.equal(check(next,[back]).amount,5200)
 const swapped=saveOffer(next,picked({...back,price:300},3))
 assert.equal(check(swapped,[back]).amount,3200)
 const both=saveOffer(swapped,picked({...full,kind:1},4))
 assert.equal(check(both,[out,back]).amount,4200)
 assert.deepEqual(check(both,[out,back]).lines[0].auto,[])
})
test('旧未税票仅在平台、日期、航班、票面价一致时补税，不更改保存记录或预约',()=>{
 const old={kind:1,id:1,selected:true,name:'航司',unit:'adult',currency:'CNY',price:400,title:'9C123 · PVG 10:00 → NRT 12:00',direction:'去程',date:trip.start,memo:'成人单程未税起价'}
 const same={...out,basePrice:400,adultTax:100}
 assert.equal(check([old],[same,back]).amount,4800)
 assert.equal(old.price,400)
 for(const v of [{name:'其他'},{number:'9C222'},{date:trip.end},{basePrice:300}]){
  assert.equal(check([old],[{...same,...v},back]).amount,4400)
 }
 assert.equal(check([{...old,booked:true}],[same,back]).amount,4400)
})
test('两程均有独立儿童价时，预算按年龄逐一加总',()=>{
 const t=check([picked({...out,childPrices:[100,200]},1)],[{...back,childPrices:[150,300]}])
 assert.equal(t.amount,3150)
 assert.equal(t.lines[0].childEstimate,false)
})

import {referenceOffer} from './airPrice.js'
test('时刻表仅手动选用后按人计入预估，替换一程不重复收费',()=>{
 const refs=[out,back].map((q,i)=>referenceOffer({...q,scope:i?'connection':'flight',name:'12Go',
  number:i?'AB200-AB300':'AB100',depart:'09:30',arrive:'12:00',basis:'时刻表单程参考价'}))
 assert.equal(check([],refs).amount,null)
 const first=saveOffer([],picked(refs[0],1))
 assert.equal(check(first,refs).lines[0].pending,'返程')
 const both=saveOffer(first,picked(refs[1],2))
 assert.equal(check(both,refs).amount,4800)
 assert.equal(check(both,refs).confirmed,0)
 assert.match(refs[1].title,/AB200 → AB300/)
 const noKids=budget({...trip,childAges:[],offers:both},{CNY:1})
 assert.equal(noKids.amount,2400)
 assert.ok(noKids.estimated)
 assert.equal(check(saveOffer(both,picked({...back,price:400},3)),refs).amount,3600)
})
