import {pairs,routeURL} from '../src/airports.js'
const chinese={Guangzhou:'广州',Shanghai:'上海',Shenzhen:'深圳',Fuzhou:'福州',Ningbo:'宁波',Xiamen:'厦门',Hangzhou:'杭州',Beijing:'北京',Chongqing:'重庆',Tianjin:'天津',Chengdu:'成都',Macau:'澳门','Hong Kong':'香港',Hanoi:'河内',Singapore:'新加坡',Bangkok:'曼谷',Seoul:'首尔',Taipei:'台北','Kuala Lumpur':'吉隆坡',Dubai:'迪拜',Doha:'多哈',Istanbul:'伊斯坦布尔'}
export function parseRoute(text,a,b){
 const lines=text.split('\n').map(l=>l.trim()).filter(Boolean)
 const i=lines.indexOf(a),j=lines.indexOf(b)
 if(i<0||j<=i||!text.includes(a+' to '+b))return
 const date=text.match(/Last updated on:\s*([A-Za-z]+ \d+, \d{4})/)?.[1]
 const source={a,b,date,url:routeURL(a,b)}
 const direct=text.match(/Flight time\s+(?:(\d+) hours?(?: and )?)?\s*(?:(\d+) minutes?)?/i)
 if(/Direct flights from /i.test(text)&&direct&&(direct[1]||direct[2])){
  return {...source,options:[{minutes:Number(direct[1]||0)*60+Number(direct[2]||0),via:''}]}
 }
 const options=[]
 for(const [,city,h,m] of text.matchAll(/^via ([^\r\n]{1,65})\s+(\d{1,2})h\s*(\d\d)/gm)){
  const via=chinese[city.trim()]||city.trim()
  if(Number(m)<60&&!options.some(x=>x.via===via))options.push({via,minutes:+h*60+(+m)})
 }
 if(options.length)return {...source,options:options.slice(0,3)}
}
async function leg(context,a,b,iso){
 const p=await context.newPage()
 try{
  const response=await p.goto(routeURL(a,b),{waitUntil:'domcontentloaded',timeout:11500})
  await p.getByText(/Stopover options|Flight schedule/i).first().waitFor({timeout:6500}).catch(()=>{})
  if(!response?.ok())return
  const route=parseRoute(await p.locator('body').innerText({timeout:2500}),a,b)
  if(route&&!route.options[0].via)route.schedule=await schedule(p,iso).catch(()=>null)
  return route
 }catch{}finally{await p.close().catch(()=>{})}
}
export async function routeGuide(page,t){
 const list=pairs(t)
 if(!list.length)return {rows:[],status:'请核对城市或输入机场三字码'}
 const routes=[]
 const deadline=Date.now()+22000
 for(const [a,b] of list){
  if(Date.now()>deadline)break
  const [out,back]=await Promise.all([leg(page.context(),a,b,t.start),leg(page.context(),b,a,t.end)])
  if(out||back)routes.push({a,b,out,back})
 }
 return {status:routes.length?'已获取航线参考':'暂无航线资料',routes,rows:[]}
}

// Read the month label and the published operating dates together. Do not
// apply the current month's schedule to a future trip.
export function scheduleSummary(month,services,iso,requestedMonthLoaded){
 const selected=month===iso.slice(0,7)
 const day=Number(iso.slice(8))
 const matches=selected?services.filter(s=>s.days.includes(day)):[]
 const alternatives=selected?services.flatMap(s=>s.days).filter(n=>n!==day):[]
 const nearby=[...new Set(alternatives)].sort((a,b)=>Math.abs(a-day)-Math.abs(b-day)).slice(0,3)
 const display=(matches.length?matches:services).slice(0,3)
 return {month,iso,nearby,matched:!!matches.length,checked:selected&&requestedMonthLoaded,
  services:display.map(({number,company,depart,arrive})=>({number,company,depart,arrive}))}
}
async function schedule(p,iso){
 const calendar=p.locator('.datepicker').first()
 const month=async()=>{
  const cell=calendar.locator('[data-year][data-month]').first()
  return cell.evaluate(e=>e.dataset.year+'-'+String(Number(e.dataset.month)+1).padStart(2,'0'),null,{timeout:1800})
 }
 const read=async()=>p.locator('.schedule-table-body [data-dates]').evaluateAll(rows=>rows.map(row=>{
  const text=sel=>row.querySelector(sel)?.textContent.trim()
  return {number:text('.flightno p'),company:text('.airline .text p'),depart:text('.dep p'),arrive:text('.des p'),days:row.dataset.dates.split(',').map(Number)}
 }).filter(row=>row.number&&row.depart&&row.arrive))
 const initial=await month(),first=await read()
 const target=iso.slice(0,7)
 const fallback=scheduleSummary(initial,first,iso,initial===target)
 if(initial===target||initial>target)return fallback
 const next=calendar.locator('[data-action="next"]')
 try{
  await next.scrollIntoViewIfNeeded({timeout:2000})
  await p.waitForLoadState('load',{timeout:4000}).catch(()=>{})
  await p.waitForTimeout(2000)
  for(let i=0;i<3;i++){
   const nextMonth=await next.getAttribute('data-ym')
   if(!nextMonth||nextMonth>target)break
   const [year,m]=nextMonth.split('-')
   const cell=calendar.locator('[data-year="'+year+'"][data-month="'+(Number(m)-1)+'"]').first()
   for(let k=0;k<2&&!await cell.count();k++){
    await next.click({timeout:2000})
    await cell.waitFor({timeout:3900}).catch(()=>{})
   }
   if(await month()!==nextMonth)break
   await p.waitForTimeout(380)
   if(nextMonth===target){
    const services=await read()
    const summary=scheduleSummary(target,services,iso,true)
    return services.length?summary:{...summary,month:initial,services:fallback.services}
   }
  }
 }catch{}
 return fallback
}
