import {iata} from '../src/places.js'
// The booking form distinguishes passengers under 2, from 2 to 11 and 12+.
export function gxParty({people=1,childAges=[]}){
 return {adult:people+childAges.filter(v=>v>=12).length,child:childAges.filter(v=>v>=2&&v<12).length,baby:childAges.filter(v=>v<2).length}
}
export async function gxSearch(page,t,url){
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:17000})
 const close=page.getByRole('button',{name:'确定',exact:true}).first()
 await close.click({timeout:4500}).catch(()=>{})
 for(const [id,code] of [['trpDeparture',iata(t.from)],['trpArrival',iata(t.to)]]){
  const field=page.locator('#'+id)
  if(!/^[A-Z]{3}$/.test(code))return {status:'请确认机场',rows:[]}
  await field.fill('')
  await field.pressSequentially(code,{delay:110})
  const option=page.locator('.city-list li[data-code="'+code+'"]:visible').first()
  if(!await option.waitFor({timeout:3600}).then(()=>true,()=>false))return {status:'官网未提供 '+code+' 选项',rows:[]}
  await option.click()
 }
 await page.locator('#DepartDateInput').click()
 const [year,month,day]=t.start.split('-').map(Number)
 const cell=page.locator('td[data-year="'+year+'"][data-month="'+(month-1)+'"] a[data-date="'+day+'"]:visible').first()
 for(let i=0;i<12&&!await cell.isVisible();i++){
  const next=page.locator('.ui-datepicker-next:visible').first()
  if(!await next.isVisible())break
  await next.click()
  await page.waitForTimeout(190)
 }
 await cell.click({timeout:1800})
 if(await page.locator('#DepartDateInput').inputValue()!==t.start)return {status:'日期未带入',rows:[]}
 const party=gxParty(t)
 if(party.adult>1||party.child||party.baby){
  await page.locator('.passenger-select-context:visible').first().click()
  for(const [type,count] of Object.entries(party)){
   const plus=page.locator('.select-passenger .icon-add[data-type="'+type+'"]:visible').first()
   for(let i=type==='adult'?1:0;i<count;i++){
    if(!await plus.isVisible()||await plus.evaluate(e=>e.classList.contains('disabled')))return {rows:[],status:'官网不支持此人数或年龄组合'}
    await plus.click()
   }
  }
 }
 await page.locator('.search-button:visible').first().click()
 await page.locator('#contentMain .n-flight_item').first().waitFor({timeout:10500}).catch(()=>{})
}
