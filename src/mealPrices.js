// Public menu references are keyed to the exact guide listing, never a name or a trip.
const menus=new Map([
 ['bangkok-region/bangkok/restaurant/suhring',['฿',7800,'泰铢','品鉴菜单起价','2026-11','https://alpha-0619.github.io/bangkok-menus/suhring/']],
 ['bangkok-region/bangkok/restaurant/sorn',['฿',8800,'泰铢','经典菜单','2026-12','https://thaimag.com/bangkok-nightlife/sorn']],
 ['bangkok-region/bangkok/restaurant/blue-by-alain-ducasse',['฿',4500,'泰铢','三道式探索菜单','2026-10','https://www.blue-alainducasse.com/wp-content/uploads/2026/10/2026.10.20-AUTUMM-SIGNATURE-MENU.pdf']],
 ['bangkok-region/bangkok/restaurant/gaa-1194845',['฿',6200,'泰铢','品鉴菜单','2027-01','https://www.gaabkk.com/']],
 ['ile-de-france/paris/restaurant/septime',['€',85,'欧元','五道式午餐','2027-01','https://septime-charonne.fr/en']]
])
export const bands=['价位待查','经济','适中','较高','高端']
export function menuPrice(r){
 const record=menus.get(r.url?.replace('https://guide.michelin.com/en/',''))
 if(!record)return null
 const [symbol,amount,currency,menu,date,url]=record
 const n=amount.toLocaleString('en-US')
 return {label:symbol+n,description:menu+' · '+n+' '+currency+' / 人'+(currency==='泰铢'?' · 另计税费及服务费':''),url,date}
}
export function pinGroups(points,project,focus){
 const groups=[]
 const rank=r=>r.url===focus?2:menuPrice(r)?1:0
 for(const r of [...points].sort((a,b)=>rank(b)-rank(a))){
  const {x,y}=project(r)
  const near=groups.find(p=>Math.abs(p.x-x)<102&&Math.abs(p.y-y)<40)
  if(near)near.list.push(r)
  else groups.push({x,y,list:[r]})
 }
 return groups.map(({list})=>{
  const r=list[0],price=menuPrice(r),active=r.url===focus
  const cluster=list.length>1&&!active&&!price
  const levels=list.map(p=>p.level).filter(Boolean)
  const band=levels.length?bands[Math.min(...levels)]+(new Set(levels).size>1?'起':''):'待查'
  const text=cluster?list.length+'家 · '+band:(r.tier>0?'★ ':r.tier===0?'必 ':'选 ')+(price?.label||bands[r.level]||bands[0])
  return {list,cluster,active,text}
 })
}
