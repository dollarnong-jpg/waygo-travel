import {timetable} from '../src/airPrice.js'
import {price} from './extract.mjs'

export function tableFares(plan,{heading,rows,extra=[],currency}){
 const codes=[...heading.matchAll(/\(([A-Z]{3})\)/g)].map(m=>m[1])
 if(!plan.from||!plan.to||codes[0]!==plan.from||codes[1]!==plan.to)return []
 const result=[]
 function add(number,depart,arrive,amount){
  if(!amount||!number||!/^([A-Z0-9]{2}\d{1,4}[A-Z]?)(-[A-Z0-9]{2}\d{1,4}[A-Z]?)*$/.test(number)||![depart,arrive].every(s=>/^\d{2}:\d{2}$/.test(s)))return
  if(result.some(q=>q.number===number))return
  result.push({...plan,number,depart,arrive,...amount,scope:number.includes('-')?'connection':'flight',name:'12Go',basis:'时刻表单程参考价'})
 }
 for(const [,number,seat,depart,arrive,raw] of rows){
  if(!raw||!number||seat!=='Economy')continue
  const money=raw.startsWith('$')?currency==='USD'?'USD'+raw.slice(1):'':raw
  add(number,depart,arrive,price(money))
 }
 for(const [number,depart,arrive,amount,fx] of extra){
  if(/^[A-Z]{3}$/.test(fx))add(number,depart,arrive,price(fx+amount))
 }
 return result
}
async function read(page,plan){
 if(!plan)return []
 const resp=await page.goto(plan.url,{waitUntil:'commit',timeout:9500})
 if(!resp?.ok())return []
 await page.locator('table tr td').first().waitFor({timeout:13000})
 const more=page.getByText('Show more',{exact:true}).first()
 if(await more.isVisible())await more.click({timeout:1300}).catch(()=>{})
 await page.waitForTimeout(320)
 const data=await page.evaluate(()=>{
  const heading=document.querySelector('h1')?.innerText||''
  const currency=document.body.innerText.slice(0,160).match(/•([A-Z]{3})/)?.[1]
  const rows=Array.from(document.querySelectorAll('table tr'),tr=>Array.from(tr.querySelectorAll('td'),td=>td.innerText.trim()))
  const extra=[]
  // Some route pages publish a second airline timetable in their page data.
  try{
   const fragments=JSON.parse(document.querySelector('#__NUXT_DATA__').textContent)
   for(const fragment of fragments){
    if(Array.isArray(fragment)&&fragment.length===7){
     const [,n,seat,dep,arr,v]=fragment.map(i=>fragments[fragments[i]?.value])
     if(seat==='Economy'&&v?.fxCode)extra.push([n,dep,arr,fragments[v.amount],fragments[v.fxCode]])
    }
    if(typeof fragment!=='string'||!fragment.includes('travel-to-timetable-table'))continue
    for(const row of fragment.match(/<tr>.*?<\/tr>/gs)||[]){
     const n=row.match(/class="b_number">#([A-Z0-9]+)</)?.[1]
     const time=row.match(/(\d\d:\d\d) - (\d\d:\d\d)/)
     const amount=row.match(/data-price-amount="([\d.]+)" data-price-fx="([A-Z]{3})"/)
     if(n&&time&&amount&&row.includes('Economy'))extra.push([n,time[1],time[2],amount[1],amount[2]])
    }
   }
  }catch{}
  return {heading,rows,extra,currency}
 })
 return tableFares(plan,data)
}
export async function referenceFares(page,t,emit=()=>{}){
 const other=await page.context().newPage()
 const refs=[]
 try{
  await Promise.all([page,other].map(async(tab,i)=>{
   const plan=timetable(t,i===1)
   let rows
   try{rows=await read(tab,plan)}
   catch(e){
    if(e.name!=='TimeoutError'||tab.isClosed()||/captcha|verify|challenge/i.test(tab.url()))return
    rows=await read(tab,plan).catch(()=>[])
   }
   if(rows.length){refs.push(...rows);emit([],refs.slice())}
  }))
  return {rows:[],refs,status:refs.length?'已读取单程参考价':'暂无同航线参考价'}
 }finally{await other.close().catch(()=>{})}
}
