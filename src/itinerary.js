import {city} from './places.js'
import {ages} from './search.js'
import {dist,hasPos,days,optimize} from './core.js'

export const bangkokSources=[
 ['曼谷市旅游局 · 王城导览','https://cms-visit.bangkok.go.th/uploads/BKK_Sketch_i_Dea_AW_Rattanakosin_EN_Layout_003_Text_D_3_26_07_03_82022ac03d.pdf#page=18'],
 ['抖音 · 郑王庙日落机位','https://www.douyin.com/video/7721430714324238569'],
 ['抖音 · 湄南河沿岸玩法','https://www.douyin.com/video/7654608849857138403'],
 ['曼谷市旅游局 · 唐人街','https://cms-visit.bangkok.go.th/uploads/BKK_Sketch_i_Dea_AW_Yaowarat_EN_Layout_002_Text_D_2_26_07_03_2a65f5b12d.pdf#page=30'],
 ['泰国旅游局 · 曼谷','https://www.tourismthailand.org/Destinations/Provinces/bangkok/219']
]
export const isBkk=t=>city(t.to)?.en==='Bangkok'
const extras=[
 {name:'帕空花市',lat:13.742,lng:100.496},
 {name:'暹罗天地 ICONSIAM',lat:13.7265,lng:100.5103},
 {name:'河滨夜市 Asiatique',lat:13.7045,lng:100.5032}
]
export const catalog=t=>combine(t,isBkk(t)?extras:[])
const themes=['抵达后逛暹罗商圈','王宫、卧佛与湄南河日落','老城登高、花市与街头小吃','河上看城与夜市摩天轮','湖畔散步，留足返程时间']
const groups=[['暹罗广场','四面佛'],['大皇宫','卧佛寺','郑王庙'],['金山寺','帕空花市','唐人街'],['考山路','暹罗天地 ICONSIAM','河滨夜市 Asiatique'],['伦披尼公园']]
const slots=[[900,1020],[510,720,900],[600,855,1020],[660,840,1050],[480]]
export function suggested(t){
 if(!isBkk(t)||days(t)!==5)return
 const list=catalog(t)
 return groups.map(row=>row.map(n=>list.find(p=>p.name===n)))
}
export function upgrade(t){
 if(t.edited||t.pace!==3||t.routeVersion||!isBkk(t)||days(t)!==5)return t
 const stops=suggested(t)
 if(t.stops.flat().some(p=>!stops.flat().some(s=>s.name===p.name)))return t
 return {...t,stops,routeVersion:2}
}
const details={
 '暹罗广场':[90,'逛 Siam Square 小巷的设计店，找一间甜品店歇脚。想在室内活动，可把逛街换成暹罗百丽宫的海洋馆，另查套票。',4],
 '四面佛':[35,'从天桥看拉差帕颂路口，入内沿外围参观，遇到传统舞蹈可在旁安静欣赏。',4],
 '大皇宫':[150,'先到玉佛寺看回廊壁画，再绕节基殿外观，比较泰式屋顶和西式立面。出发前核对皇室活动及入场要求。',0],
 '卧佛寺':[90,'午餐后看卧佛足底的贝母镶嵌，再到庭院找四色佛塔和石刻。留一段时间坐下休息。',0],
 '郑王庙':[105,'近看塔身彩瓷，沿塔基绕行一圈。傍晚乘船回到 Tha Tien 一侧，隔河拍塔影和亮灯，先确认返航班次。',1],
 '金山寺':[75,'沿环山阶梯上行，听沿路风铃，登高看老城屋顶。正午前下山，午饭留在老城。',4],
 '帕空花市':[60,'从花摊外侧看兰花、茉莉花环和手工串花。想拍摊主工作，先征得同意。',2],
 '唐人街':[120,'从耀华力路的霓虹招牌开始散步，挑两三家摊位分食粿条、烤串和甜品。回程可往 Wat Mangkon 地铁站走。',3],
 '考山路':[75,'从考山路走到 Rambuttri 小巷，看看街边摊位，在树荫下吃午餐。白天来更适合慢逛。',2],
 '暹罗天地 ICONSIAM':[150,'先逛 G 层室内市集，试小份泰式点心，再到临河露台拍船只经过和对岸天际线。',2],
 '河滨夜市 Asiatique':[120,'从滨河步道走到旧仓库街区，晚餐后看摩天轮夜景。想乘坐摩天轮请另查票价与营业安排。',2],
 '伦披尼公园':[60,'早晨沿湖散步，找树荫看水鸟和晨练人群。回酒店取行李，按返程航班时间决定是否保留此站。',4]
}
const paths={
 '暹罗广场|四面佛':'沿 Siam 至 Chit Lom 的高架步道步行，经过 CentralWorld 一带。',
 '大皇宫|卧佛寺':'从王宫外沿 Sanam Chai 路往南走，先在卧佛寺附近午餐。',
 '卧佛寺|郑王庙':'步行至 Tha Tien 码头，确认当日渡口后乘船过河。',
 '金山寺|帕空花市':'午餐后打车前往 Pak Khlong Talat，在花市入口下车。',
 '帕空花市|唐人街':'步行至 Sanam Chai 站，坐 MRT 到 Wat Mangkon 站，再步行到耀华力路。',
 '考山路|暹罗天地 ICONSIAM':'步行到 Phra Arthit 码头，确认停靠 ICONSIAM 的船班，沿湄南河南下。',
 '暹罗天地 ICONSIAM|河滨夜市 Asiatique':'先查码头当天船班，必要时经 Sathorn 码头换船，也可直接打车。'
}
const ideas=[
 [/海游馆|海洋馆|水族|Aquarium/i,120,'先看主水槽和环形观察窗，再看小型生物展区。入馆时确认当天的讲解或喂食展示场次。'],
 [/动物园|野生|Zoo/i,150,'入园先看当天保育讲解时间，选两三个动物展区串联，午后安排室内展馆。'],
 [/乐园|乐场|环球影城|迪士尼|Theme Park/i,300,'先按身高和兴趣选两个热门项目，再安排一场演出。建议为排队留足时间，必要时删减当天其他站。'],
 [/游船|码头|Cruise|Ferry/i,90,'先看码头的航线图和末班时间，确认上下船地点，再选景观航线。尽量在天色尚亮时上船。'],
 [/阁|摩天轮|Skyline|Observatory/i,75,'先从街面对准地标拍纵向构图，再查观景层或乘坐时段；能见度不佳时改逛周边街区。'],
 [/堀|商店街|商圈|商场|Mall|Market|商店|购物/i,90,'从主街挑两样特色小吃，逛一间本地商店。傍晚可拍街灯与橱窗，按原路或平行街道返回。'],
 [/温泉|Spa/i,120,'先确认入场条件和可选项目，安排一段泡汤或足浴，结束后留休息时间。'],
 [/教堂|Cathedral|Church|Temple|Shrine/i,60,'先从广场看建筑外观，再参观开放的内部区域。避开仪式时段，按现场规则拍摄。'],
 [/展览|Museum|Gallery|美術館/i,100,'入馆先查导览时段，选择当地历史或代表作品展区，再安排一个临展。'],
 [/城(?: |$)|城址|Castle|Palace/i,110,'先沿外围看城墙、入口和建筑布局，再选一处开放的内部展区了解历史，最后到庭院取景。'],
 [/Park|Garden|植物|花园|公園/i,70,'从主入口沿景观步道散步，找一处开阔视角，再绕到树荫下休息。'],
 [/博物|美术|艺术|画廊|美術/ ,120,'进馆先选一个常设展和一件想看的展品，再安排临展。出发前确认预约时段和休馆日。'],
 [/寺|神宫|神社|教堂|大教堂|圣母|清真|佛/,75,'先看入口与主殿的建筑布局，再绕到侧面观察雕刻和装饰。入内前留意衣着及摄影要求。'],
 [/夜市|市场|市集|唐人街|美食/,90,'先走一圈挑两种当地小吃，分食后逛手作摊位，给排队和休息留时间。'],
 [/公园|湖|河|溪|海滩|海岸|海边|瀑布|湾/,70,'沿水边或步道走一小段，找开阔处拍全景，回程预留休息时间。'],
 [/塔|观景|山|岩|大厦|峰/,90,'先确认登高入口与末班交通，登高看全景，再从地面换个角度拍建筑或山形。'],
 [/宫|城堡|遗址|古城|城墙/,120,'按导览图先看主建筑，再走庭院与回廊。留意开放区域和预约要求。'],
 [/街|市场|广场|区|巷|路|门|桥|楼/,75,'从地标正面开始，沿周边街巷步行一圈，找当地小店和街景机位。']
]
const time=m=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
export function routeDay(t,index){
 const pts=t.stops[index]
 const special=isBkk(t)&&days(t)===5&&pts.map(p=>p.name).join('|')===groups[index]?.join('|')
 let start=540
 const steps=pts.map((p,i)=>{
  const prev=pts[i-1],path=isBkk(t)&&prev&&paths[prev.name+'|'+p.name]
  const km=prev&&hasPos(prev)&&hasPos(p)?dist(prev,p):null
  const walk=km!==null&&km<=1
  const transfer=!prev?'':path||(walk?'建议步行，过河或道路不通时改乘公共交通。':'建议先查公共交通，换乘多时可打车。')
  const custom=!p.meal&&isBkk(t)&&details[p.name]
  const [minutes,activity,ref]=p.meal?[90,'计划用餐，未代订。请核对营业时段、订座及儿童入店规定。']:custom||ideas.find(([re])=>re.test(p.name+' '+(p.category||'')))?.slice(1)||[60,'先看主要地标，沿周边步行探索并拍照，预留时间确认下一段交通。']
  if(special)start=slots[index][i]
  else if(i){start+=walk?20:45;if(!p.meal&&!prev.meal&&start>=690&&start<810)start+=60}
  if(p.meal)start=Math.max(start,720)
  const range=start+minutes<=1440?time(start)+'–'+time(start+minutes):'建议另排一天'
  start+=minutes
  const matches=Object.values(t.guides||{}).flat().filter(q=>p.name.length>=2&&q.title.includes(p.name)&&q.url)
  const experience=matches.find(q=>q.name!=='去哪儿网')||matches[0]
  return {...p,minutes,range,experience,activity:(p.info?p.info+'。':'')+activity,transfer,km,source:custom?bangkokSources[ref]:p.url?[p.source||'地点详情',p.url]:null}
 })
 const family=ages(t).length>0
 return {title:special?themes[index]:pts.map(p=>p.name).join(' → ')||'自由活动',steps,
  note:family?(special&&index===1?'亲子建议：午饭后先休息，郑王庙可只游塔基。':'亲子建议：午后留一段室内休息时间，最后一站可视体力取舍。'):''}
}

export function combine(t,items){
 const unique=[]
 const fixed=city(t.to)?.points||[]
 const key=name=>name.normalize('NFKC').toLowerCase().replace(/[\s·・]+/g,'')
 function samePlace(a,b){
  const km=dist(a,b)
  const x=key(a.name),y=key(b.name)
  if(x===y||km<0.08)return true
  const [short,long]=x.length<y.length?[x,y]:[y,x]
  return km<1.5&&short.length>=4&&long.endsWith(short)
 }
 for(const p of [...fixed,...items,...(t.discovered||[]),...(t.wiki||[])]){
  if(!hasPos(p)||!p.name||unique.some(a=>samePlace(a,p)))continue
  unique.push(p)
 }
 return unique
}

// Changing the daily limit fills the day in view first. Keep custom stops
// ahead of suggestions and preserve the original date of every meal.
export function regroup(t,pace,day=0){
 const current=t.stops.flat().filter(p=>!p.meal)
 const candidates=[...current,...catalog(t),...(t.reserve||[])]
 const seen=new Set()
 const unique=candidates.filter(p=>!seen.has(p.name)&&seen.add(p.name))
 const pool=unique.slice(0,pace*t.stops.length)
 const result=t.stops.map(a=>a.filter(p=>p.meal))
 const order=result.map((_,i)=>i).sort((a,b)=>Number(b===day)-Number(a===day))
 order.forEach((idx,i)=>{
  const count=i===0?Math.min(pace,pool.length):Math.min(pace,Math.ceil(pool.length/(order.length-i)))
  if(!count)return
  const seed=t.stops[idx].find(p=>pool.includes(p))
  const first=pool.splice(seed?pool.indexOf(seed):0,1)[0]
  if(hasPos(first))pool.sort((a,b)=>(hasPos(a)?dist(a,first):Infinity)-(hasPos(b)?dist(b,first):Infinity))
  result[idx].unshift(...optimize([first,...pool.splice(0,count-1)]))
 })
 return {pace,stops:result,reserve:unique.slice(pace*result.length),edited:true}
}
