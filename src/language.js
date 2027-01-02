import {platforms,localService} from './platforms.js'
const labels=new Map([
 ...platforms.filter(p=>p.cn).map(p=>[p.name,p.cn]),
 ['Google 酒店','谷歌酒店'],['Google Flights','谷歌航班'],['Google Maps','谷歌地图'],['Google 搜索','谷歌搜索'],
 ['12Go','交通预订平台'],['FlightConnections','航线查询'],['Hostelworld','青年旅舍预订'],['Halalbooking.com','清真住宿预订'],
 ['Bluepillow.hk','蓝枕住宿比价'],['BookMyBooking.com','住宿预订平台'],['Expedia','亿客行'],['Airbnb','爱彼迎'],['Trip','携程国际版'],
 ['Tripadvisor','猫途鹰'],['Klook','客路旅行'],['Headout','当地玩乐平台'],['Booking','缤客'],['Priceline','旅游预订平台'],
 ['Spring Airlines','春秋航空'],['GX Airlines','北部湾航空'],['China Southern Airlines','中国南方航空'],['China Eastern Airlines','中国东方航空'],
 ['Air China','中国国际航空'],['Thai Airways','泰国国际航空'],['Thai AirAsia','泰国亚洲航空'],['AirAsia','亚洲航空'],
 ['BTS','轻轨'],['MRT','地铁'],['Cubic Hotel Pratunam','水门立方酒店'],['lebua at State Tower','莲花大酒店（国家大厦）']
])
const namesLower=new Map([...labels].map(([name,cn])=>[name.toLowerCase(),cn]))
export const platformCN=name=>namesLower.get(String(name).toLowerCase())||name
const terms=[
 ['Royal Thai Cooking Class','皇家泰式烹饪课'],['Cooking Class','烹饪课'],['Food Tour','美食之旅'],['City Tour','城市观光'],['Walking Tour','徒步游览'],['Airport Transfer','机场接送'],['Dinner Cruise','晚餐游船'],['Round Trip','往返'],['Longtail Boat','长尾船'],['Grand Palace','大皇宫'],['Admission Ticket','入场门票'],['Observation Deck','观景台'],
 ['Bangkok Grand Palace and Emerald Buddha','曼谷大皇宫与玉佛寺'],['Bangkok Canal Tours','曼谷运河游'],
 ['Bangkok Suvarnabhumi Airport','曼谷素万那普机场'],['Coral Lounge Access for International Departure','国际出发区珊瑚贵宾厅使用权'],
 ['Chao Phraya River and Wat Arun Temple by Long Tail Boat','乘长尾船游湄南河和郑王庙'],['Small-Group Guided Longtail Boat Tour','小团导览长尾船游'],
 ['Bangkok Canal','曼谷运河'],['Guided Walking Tour','步行导览'],['Grand Palace','大皇宫'],['Emerald Buddha','玉佛寺'],['Wat Arun','郑王庙'],
 ['Chao Phraya River','湄南河'],['Siam Square','暹罗广场'],['Chit Lom','奇隆站'],['CentralWorld','尚泰世界购物中心'],['Siam','暹罗站'],
 ['Sanam Chai','沙南猜站'],['Tha Tien','塔田'],['Pak Khlong Talat','帕空花市'],['Wat Mangkon','龙莲寺站'],['Phra Athit','帕阿提'],['Sathorn','沙吞'],['ICONSIAM','暹罗天地'],['Asiatique','河滨夜市'],
 ['Airport','机场'],['Bangkok','曼谷'],['Hotel','酒店'],['Resort','度假村'],['Spa','水疗'],['Hostel','青年旅舍'],['Museum','博物馆'],['Tickets','门票'],['Day Trip','一日游'],['Private Tour','私人导览'],['Tour','游览'],['City','城市'],['Restaurant','餐厅']
].sort((a,b)=>b[0].length-a[0].length)
export function glossary(value){
 const s=String(value||'')
 if(platformCN(s)!==s)return platformCN(s)
 return terms.reduce((t,[en,cn])=>t.replace(new RegExp('\\b'+en+'\\b','gi'),cn),s)
}
export const needsChinese=s=>/[a-zA-Z]{4,}|[a-z]{2,}|[\u0e00-\u0e7f\u3040-\u30ff\uac00-\ud7af\u0400-\u052f\u0600-\u06ff\u0900-\u097f\u0370-\u03ff]/.test(s)
export function sourceLanguage(s){
 for(const [lang,re] of [['th',/[ก-๛]/],['ja',/[ぁ-ヿ]/],['ko',/[가-힣]/],['ru',/[Ѐ-ӿ]/],['ar',/[؀-ۿ]/],['hi',/[ऀ-ॿ]/],['el',/[Ͱ-Ͽ]/],['vi',/[Đđạ-ỹ]/],['fr',/\b(rue|hôtel|château|musée|église|jardin|maison|cuisine)\b/i],['de',/straße|platz|schloss/i],['es',/\b(calle|plaza|museo)\b/i]])if(re.test(s))return lang
 return 'en'
}
const memory=new Map(),jobs=new Map(),queue=[]
let running=0,quota=false
const safe=s=>s.length<=240&&!/(?:https?:|@|\d{7,}|[?&](?:key|token)=)/i.test(s)
// Validate browser, local and remote output alike, including older session entries.
export function usableTranslation(s,value){
 if(typeof value!=='string'||value===s||value.length>s.length*3+20||!/[一-龥]/.test(value))return false
 if(/(?:<|&lt;)\s*\/?(?:unk|pad|unk_token|s|eos)\s*(?:>|&gt;)|\[unk\]|\uFFFD|MYMEMORY|QUOTA|https?:/i.test(value))return false
 const compact=value.replace(/[\s，。、,.·-]/g,'')
 return !/(.{2,12})\1{3,}|([^\d])\2{6,}/u.test(compact)
}
function cached(s){
 if(platformCN(s)!==s)return platformCN(s)
 if(memory.has(s))return memory.get(s)
 try{
  const key='wg.zh.'+s,value=sessionStorage.getItem(key)
  if(usableTranslation(s,value))return value
  if(value!=null)sessionStorage.removeItem(key)
 }catch{}
 return null
}
async function translate(s){
 const sourceLanguageCode=sourceLanguage(s)
 try{
  const r=await fetch(localService+'/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:s,lang:sourceLanguageCode}),signal:AbortSignal.timeout(12500)})
  if(r.ok){
   const {text}=await r.json()
   if(usableTranslation(s,text))return text
  }
 }catch{}
 if(globalThis.Translator){
  const browserTranslation=async()=>{
 const config={sourceLanguage:sourceLanguageCode,targetLanguage:'zh'}
 try{
  if(globalThis.Translator&&await Translator.availability(config)==='available'){
   const translator=await Translator.create(config)
   try{
    const out=await translator.translate(s)
    if(usableTranslation(s,out))return out
   }finally{translator.destroy()}
  }
 }catch{}
  }
  const value=await Promise.race([browserTranslation(),new Promise(resolve=>setTimeout(resolve,2200))])
  if(value)return value
 }
 if(quota)return
 const params=new URLSearchParams({q:s,langpair:sourceLanguageCode+'|zh-CN'})
 const res=await fetch('https://api.mymemory.translated.net/get?'+params,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6200)})
 if(res.status===429)quota=true
 if(!res.ok)return
 const data=await res.json(),out=data.responseData?.translatedText?.trim()
 if(data.responseStatus===429||data.quotaFinished)quota=true
 if(data.responseStatus===200&&usableTranslation(s,out))return out
}
function drain(){
 while(running<3&&queue.length){
  const {s,done,watchers}=queue.shift()
  if(!watchers.some(alive=>alive())){
   jobs.delete(s);done(null);continue
  }
  running++
  translate(s).then(v=>{
   if(v){
    memory.set(s,v)
    try{sessionStorage.setItem('wg.zh.'+s,v)}catch{}
   }
   done(v)
  }).catch(()=>done(null)).finally(()=>{running--;jobs.delete(s);drain()})
 }
}
// Only used for public travel listings, never notes, custom stops, login fields or full pages.
export function translated(s,alive=()=>true){
 const v=cached(s)
 if(v)return Promise.resolve(v)
 if(!needsChinese(s)||!safe(s))return Promise.resolve(null)
 let task=jobs.get(s)
 if(!task){
  task={s,watchers:[alive]}
  task.result=new Promise(done=>{task.done=done})
  jobs.set(s,task);queue.push(task);drain()
 }else task.watchers.push(alive)
 return task.result
}
export const rendered=s=>cached(s)||glossary(s)
