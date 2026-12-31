import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {criteria} from '../src/search.js'

const file=new URL('../.flight-history.local',import.meta.url)
const records=new Map()
const ttl=24*3600*1000
const key=(p,t)=>createHash('sha256').update(JSON.stringify([p.kind===2?'hotel-checked-v2:'+p.name:p.name,criteria(t)])).digest('hex')
let saving=Promise.resolve()
function save(){
 const next=JSON.stringify([...records])
 saving=saving.then(()=>writeFile(file,next,{mode:0o600})).catch(()=>{})
 return saving
}
function prune(){
 for(const [k,v] of records)if(!(v.at>Date.now()-ttl)||records.size>40)records.delete(k)
}
try{
 const saved=JSON.parse(await readFile(file,'utf8'))
 for(const [k,v] of saved)if(v.rows?.length)records.set(k,v)
 prune()
 if(records.size!==saved.length)await save()
}catch{}
export function history(p,t){
 prune()
 return records.get(key(p,t))
}
export function remember(p,t,r){
 if(!r.rows?.length||r.at<Date.now()-ttl)return
 if(p.kind===2){
  const rows=r.rows.filter(q=>q.seller&&q.via==='Google 酒店')
  if(!rows.length)return
  r={...r,rows}
 }else if(p.kind!==1)return
 const k=key(p,t)
 records.delete(k)
 records.set(k,{at:r.at,rows:r.rows})
 prune()
 return save()
}
