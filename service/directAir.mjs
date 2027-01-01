import {gxSearch,gxParty} from './gx.mjs'
import {sourcesCN,officialURL} from '../src/official.js'
import {price} from './extract.mjs'
export function directRows(job,cards){
 const {a,b,date,source}=job
 const rows=[]
 for(const raw of cards){
  const nextDay=/^\+1/.test(raw.arrive)
  const c={...raw,arrive:raw.arrive?.replace(/^\+1\s*/,'')}
  if(c.a!==a||c.b!==b||c.date!==date||!c.number||!/^([A-Z0-9]{2})\d{1,4}[A-Z]?$/.test(c.number)||![c.depart,c.arrive].every(v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)))continue
  if(source==='GX'&&c.party){
   const {adult,child,baby}=gxParty(job)
   if(c.party.join(',')!==[adult,child,baby].join(','))continue
   c.adult=true
  }else if(source==='GX'&&((job.people||1)>1||job.childAges?.length))continue
  if(['9C','GX'].includes(source)&&(!c.number.startsWith(source)||!c.adult))continue
  const amount=price(c.amount||'')
  if(!amount||amount.currency!=='CNY'||rows.some(r=>r.number===c.number&&r.depart===c.depart))continue
  const detail=source==='GX'&&c.details?.find(d=>d.fare===amount.price&&d.tax>=0&&d.total===d.fare+d.tax)
  const taxInfo=detail?{basePrice:amount.price,adultTax:detail.tax}:null
  if(detail)amount.price=detail.total
  const basis='成人单程'+(detail||c.tax==='含税'?'含税':c.tax==='不含税'?'未税':'税费待核')+'起价'
  rows.push({...amount,...taxInfo,partyChecked:!!c.party,from:a,to:b,date,number:c.number,depart:c.depart,arrive:c.arrive,unit:'adult',basis,name:sourcesCN[source],url:officialURL(source,a,b,date),title:c.number+' · '+a+' '+c.depart+' → '+b+' '+(nextDay?'次日 ':'')+c.arrive,nextDay,note:(c.party?'已核对查询人数，官网仅列单人价。':'按单成人查询。')+'请核对儿童、余位和行李。',directSource:source})
 }
 return rows.sort((x,y)=>x.price-y.price).slice(0,30)
}
export async function extractCards(page,source){
 return page.evaluate(source=>{
  const all=(el,sel)=>Array.from(el.querySelectorAll(sel)).filter(x=>x.getClientRects().length)
  const text=(el,sel)=>el?.querySelector(sel)?.innerText.trim()||''
  const field=n=>document.querySelector('input[name="'+n+'"]')
  if(source==='9C')return all(document,'.flight-item-new').flatMap(el=>{
   if(all(el,'.f-item').length!==1)return []
   const adult=/^1\s*成人$/.test(field('TotalNum')?.value)
   const code=n=>field(n)?.dataset.code||field(n)?.dataset.citycode
   const box=all(el,'.p-info .price')[0]
   if(!box)return []
   return [{adult,a:code('OriCity'),b:code('DestCity'),date:field('FDate')?.value,number:text(el,'.f-c-name').match(/9C\s*\d{1,4}/)?.[0].replace(/\s/g,''),depart:text(el,'.f-ori em'),arrive:text(el,'.f-des em'),amount:text(box,'.currency').replace(/\s/g,''),tax:all(box,'.hanshui')[0]?.innerText.trim()==='含税价'?'含税':''}]
  })
  if(source==='GX')return all(document,'#contentMain .n-flight_item').flatMap(el=>{
   const info=Array.from(el.querySelectorAll('.airline-details-text'),x=>x.textContent)
   const cabin=all(el,'.n-flight-tab').find(tab=>text(tab,'.n-flight-tab_title')==='经济舱')
   if(info.length!==2||!cabin)return []
   const airport=v=>v.match(/[（(]([A-Z]{3})[）)]/)?.[1]
   const party=text(document,'#date').match(/(\d+)成人\s*(\d+)儿童\s*(\d+)婴儿/)?.slice(1).map(Number)
   if(!party)return []
   const cash=node=>{
    const raw=node?.textContent.trim().replaceAll(',','')
    return /^[¥￥]\d+(?:\.\d{1,2})?$/.test(raw)?Number(raw.slice(1)):NaN
   }
   const details=Array.from(el.querySelectorAll('.n-cabins_list:not(.n-cabins_list__hide) .n-flight-particular'),panel=>{
    const line=label=>Array.from(panel.querySelectorAll('.n-flight-particular_list li')).find(li=>li.firstElementChild?.textContent.trim()===label)
    return {fare:cash(line('票面价')?.lastElementChild),tax:cash(line('税费总和')?.lastElementChild),total:cash(panel.querySelector('.n-flight-particular_total span:last-child'))}
   })
   return [{party,details,a:airport(info[0]),b:airport(info[1]),date:info[0].match(/20\d\d-\d\d-\d\d/)?.[0],number:text(el,'.n-flight-info_tip').match(/GX\d{1,4}/)?.[0],depart:text(el,'.n-flight-info_left .n-flight-info_time'),arrive:text(el,'.n-flight-info_right .n-flight-info_time'),amount:text(cabin,'.n-flight-tab_price').replace(/\s/g,''),tax:text(cabin,'.n-flight-tab_remain')}]
  })
  const date=text(document,'.page-desc').match(/20\d\d-\d\d-\d\d/)?.[0]
  return all(document,'.flight-card,.iflight-card').flatMap(el=>{
   const inter=el.matches('.iflight-card')
   const href=inter?el.querySelector('.book-btn')?.href:el.href
   if(!href||inter&&text(el,'.direct')!=='直飞')return []
   const p=new URL(href).searchParams
   const [a,b,day]=(p.get('para')||'').split('*')
   if((inter?day:p.get('dd'))!==date)return []
   const [depart,arrive]=all(el,'.flight-top .time').map(x=>x.innerText.trim())
   const economy=all(el,'.cabin-row').find(row=>text(row,'.cabin-name').includes('经济'))
   const number=p.get('fn')
   if(!number||!el.innerText.replace(/\s+/g,'').includes(number))return []
   return [{a:inter?a:p.get('dcc'),b:inter?b:p.get('acc'),date,number,depart,arrive,amount:inter?text(el,'.price-main .price'):text(economy,'.price'),tax:inter&&el.innerText.includes('税费')?'含税':''}]
  })
 },source)
}
export async function directSearch(page,job){
 const {source,a,b,date}=job,url=officialURL(source,a,b,date)
 const none=status=>({rows:[],status})
 if(source==='GX'){
  const fail=await gxSearch(page,{...job,from:a,to:b,start:date},url)
  if(fail)return fail
 }else{
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:18000})
  if(response?.status()===429||page.url().includes('/429.'))return none('官网限流，稍后重查')
  if(!response?.ok())return none('平台暂不可用')
  if(source==='ume'){
   const body=await page.locator('body').innerText()
   return none(/APP下载|客户端下载|航班动态/i.test(body)?'官网引导使用客户端，未取得票价':'未找到网页查价入口')
  }
  await page.locator(source==='9C'?'.flight-item-new .currency':'.page-desc').first().waitFor({timeout:9500}).catch(()=>{})
 }
 const body=await page.locator('body').innerText()
 if(/请求过多|请求过于频繁/.test(body))return none('官网限流，稍后重查')
 if(/验证码|完成验证|访问验证|人机验证/.test(body.slice(0,200)))return none('原站需要验证')
 const rows=directRows(job,await extractCards(page,source))
 return rows.length?{rows,status:'已核对日期和航线'}:none(body.includes('暂无航班')?'原站暂无该日班次':'未取得匹配报价')
}
