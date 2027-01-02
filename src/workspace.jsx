import reportCSS from './report-export.css?raw'
import {familyFare,fareText,legOf} from './familyFare'
import {Clips} from './Clips'
import {budget,conflicts,saveOffer} from './budget'
import CostBar from './CostBar'
import Chinese from './Chinese'
import {accountsURL} from './platforms'
import {platformCN} from './language'
import MapView from './RouteMap'
import {flightTitle} from './airports'
import FlightRoutes from './FlightRoutes'
import React,{useState,useEffect,useRef} from 'react'
import {ArrowRight,ArrowLeft,ArrowUpRight,ChevronDown,ChevronUp,Check,CirclePlus,Download,Edit3,MapPin,Plus,Printer,Route,Trash2,X,Navigation,SlidersHorizontal,ClipboardList,RefreshCw,Globe,CalendarDays,ExternalLink} from 'lucide-react'
import {ages,criteria,party,travelers} from './search'
import {city} from './places'
import {routeDay,regroup,catalog as allPlaces} from './itinerary'
import Dining,{useDining,DiningReport} from './Dining'
import {withMeals} from './meals'
import LiveResults from './LiveResults'
import {categories,days,providers,stayCost,total,chosen,units,cleanURL,hasPos,plan,optimize,length,directions,mapLink,shift,dateLabel} from './core'
import 'leaflet/dist/leaflet.css'
import './workspace.css'

function Modal({title,close,children}){
 const dialog=useRef()
 useEffect(()=>{dialog.current.showModal()},[])
 return <dialog ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}><div className="modal"><div className="row between"><h3>{title}</h3><button className="round" aria-label="关闭" onClick={close}><X size={19}/></button></div>{children}</div></dialog>
}
function Quote({init,t,close,patch,rates,notify}){
 const hotel=init.kind===2
 const [q,set]=useState({kind:1,name:'',title:'',unit:hotel?'night':'all',selected:false,booked:false,price:'',date:t.start,url:'',currency:'CNY',memo:'',...init,...(hotel&&stayCost(init,t).estimate?{unit:'night'}:{})})
 const [replace,toggle]=useState(true)
 const [manualFX,changeFX]=useState(init.rate>0?String(1/init.rate):'')
 const rate=rates[q.currency]||(manualFX>0?1/Number(manualFX):0)
 const [kidPrices,setKids]=useState(()=>ages(t).map((_,i)=>init.childPrices?.[i]!=null?Number((init.childPrices[i]*(init.rate||1)).toFixed(2)):''))
 const showKids=q.kind===1&&q.unit==='adult'&&kidPrices.length>0
 const children=kidPrices.map(n=>n===''?null:Number(n))
 const stay=q.kind===2?stayCost({...q,price:Number(q.price)},t):null
 const previewFare=familyFare({...q,price:Number(q.price),childPrices:children},t)
 const clashes=t.offers.filter(o=>conflicts(o,q))
 const field=k=>({value:q[k],onChange:e=>set({...q,[k]:e.target.value})})
 function submit(e){
 e.preventDefault()
 if(!q.name.trim()||!q.title.trim()||q.url&&!cleanURL(q.url)||!(rate>0&&Number.isFinite(rate)))return notify('请检查平台、项目、汇率和链接')
 const item={...q,direction:q.kind===1?legOf(q):undefined,childPrices:showKids?children.map(n=>n==null?null:n/rate):undefined,id:q.id||crypto.randomUUID(),name:q.name.trim(),title:q.title.trim(),url:cleanURL(q.url),price:Number(q.price)/rate,original:Number(q.price),rate,stamp:new Date().toLocaleString('zh-CN')}
 if(replace&&clashes.some(o=>o.booked))return notify('已有预约，请先更改原预约标记，或选择同时计入')
 patch(current=>({offers:saveOffer(current.offers,item,replace)}));notify('已保存报价，行程费用已更新');close()
 }
 return <Modal title={q.id?'编辑报价与预约':'添加平台报价'} close={close}><form className="editor" onSubmit={submit}>
 {q.reference&&<small className="full">时刻表参考价仅用于估算。请在原站核对出行日期、可售班次和含税价格。</small>}
 <label>类别<select value={q.kind} onChange={e=>set({...q,kind:+e.target.value,unit:+e.target.value===2?'night':'all',confirmedUnit:true})}>{[1,2,3].map(i=><option key={i} value={i}>{categories[i]}</option>)}</select></label>
 <label>报价来源<input required {...field('name')} placeholder="平台名称" list="platforms"/><datalist id="platforms">{providers(t)[q.kind].map(p=><option key={p.name}>{p.name}</option>)}</datalist></label>
 <label className="full">项目名称<input required {...field('title')} placeholder={['','航班号、舱位及行李条件','酒店名、房型及退订条件','景点名、票种与入场时间'][q.kind]}/></label>
 <label>{q.sourceAt?'平台金额（请核对税费）':'含税金额'}<input type="number" min="0" max="100000000" step=".01" required {...field('price')}/></label>
 {!rates[q.currency]&&<label className="full">暂无在线汇率，请填写 1 {q.currency} 折合人民币（元）<input type="number" step="any" min="0.00000001" max="1000000" required value={manualFX} onChange={e=>changeFX(e.target.value)}/></label>}
 <label>币种<select disabled={!!q.reference} {...field('currency')}>{[...new Set([...Object.keys(rates),q.currency])].map(c=><option key={c}>{c}</option>)}</select></label>
 <label>计价方式<select value={q.unit} onChange={e=>set({...q,unit:e.target.value,confirmedUnit:true})}>{Object.entries(units).filter(([k])=>k==='all'||(q.kind===2?k==='night':k==='person'||k==='adult'||ages(t).length>0&&k==='child')).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 {q.kind===1&&<label className="full">机票行程<select aria-label="机票行程" disabled={!!q.sourceAt} value={legOf(q)} onChange={e=>set({...q,direction:e.target.value,date:e.target.value==='返程'?t.end:t.start})}>
  <option value="">往返</option><option>去程</option><option>返程</option>
 </select></label>}
 <label>使用日期<input type="date" readOnly={q.kind===1&&!!legOf(q)} min={t.start} max={t.end} required {...field('date')}/></label>
 {q.kind===2&&<small className="full">{stay.estimate?'平台未注明单位，暂按每间每晚估算。若是全程总价，请切换计价方式。':''}每间每晚{stay.nightly?'':'均价'} {stay.perNight?.toFixed(2)} {q.currency} × {stay.rooms} 间 × {stay.nights} 晚，合计 {stay.amount.toFixed(2)} {q.currency}</small>}
 {hotel&&stayCost(init,t).estimate&&q.unit==='night'&&<label className="check full"><input type="checkbox" checked={!!q.confirmedUnit} onChange={e=>set({...q,confirmedUnit:e.target.checked})}/>已核实是每间每晚价</label>}
 {showKids&&previewFare&&!previewFare.extra&&<>
  {ages(t).map((a,i)=><label key={i}>儿童 {i+1}（{a} 岁）单价 · {q.currency}<input type="number" min="0" step=".01" placeholder={'暂按成人价 '+q.price} value={kidPrices[i]} onChange={e=>setKids(kidPrices.map((n,j)=>i===j?e.target.value:n))}/></label>)}
  <small className="full">{q.direction||'本项'} · {travelers(t)} 人{previewFare.estimated?'暂估':'合计'} {previewFare.total.toFixed(2)} {q.currency}。未报价的儿童暂按成人单价计算，实际票价以平台为准。</small>
 </>}
 {q.kind!==2&&!showKids&&ages(t).length>0&&<small className="full">同行有 {ages(t).length} 名儿童。成人和儿童不同价时可分别添加，如各儿童票价不同请直接填全程总价。</small>}
 <label className="full">预订链接<input type="url" {...field('url')} placeholder="https://…"/></label>
 <label className="full">预约备注<input {...field('memo')} placeholder="出发时间、地址、取消政策等（选填）"/></label>
 <label className="check"><input type="checkbox" checked={q.selected} disabled={q.booked} onChange={()=>set({...q,selected:!q.selected})}/>加入攻略</label>
 <label className="check"><input type="checkbox" checked={q.booked} onChange={()=>set({...q,booked:!q.booked,selected:true})}/>已在平台预约</label>
 {clashes.length>0&&<label className="full">已有{categories[q.kind]}方案<select value={replace?'replace':'add'} onChange={e=>toggle(e.target.value==='replace')}><option value="replace">替换原方案，保留原报价记录</option><option value="add">同时计入，累加金额</option></select></label>}
 {q.kind===1&&legOf(q)&&<small className="full">此项为{legOf(q)}。往返预算会保留已选的另一程，缺少时自动匹配当日报价。</small>}
 <small className="full">仅记录已完成的预约，不代下单。请勿填写证件号或付款信息。</small>
 <button className="primary full">保存报价</button></form></Modal>
}
function Planner({t,patch,notify,findTickets}){
 const [undo,remember]=useState(null),[day,setDay]=useState(0),[word,type]=useState(''),[coord,setCoord]=useState('')
 const info=routeDay(t,day),pts=t.stops[day],base=allPlaces(t),catalog=[...base,...(t.reserve||[]).filter(p=>!base.some(a=>a.name===p.name))],rest=catalog.filter(p=>!t.stops.flat().some(s=>s.name===p.name))
 function update(next){patch({stops:t.stops.map((v,i)=>i===day?next:v),edited:true})}
 function add(e){e.preventDefault();const name=word.trim();if(!name)return
 let [lat,lng]=coord.split(/[,， ]+/).map(Number)
 if(coord&&(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180))return notify('请填写有效的纬度和经度')
 update([...pts,catalog.find(c=>c.name===name)||(coord?{name,lat,lng}:{name})]);type('');setCoord('')
 }
 function reorder(i,k){const a=[...pts];a.splice(i+k,0,a.splice(i,1)[0]);update(a)}
 function move(i,d){const stops=t.stops.map(a=>[...a]);stops[d].push(...stops[day].splice(i,1));patch({stops,edited:true})}
 return <section className="box planner">
 <div className="row between wrapline"><h3>每日路线</h3>{catalog.length>0&&<label>每日景点上限 <select aria-label="每日景点上限" value={t.pace} onChange={e=>{
  const next=regroup(t,+e.target.value,day)
  remember({pace:t.pace,stops:t.stops,reserve:t.reserve,edited:t.edited,after:next.stops})
  patch(next)
  notify('已重排 '+next.stops.length+' 天 · 当天 '+next.stops[day].filter(p=>!p.meal).length+' 站'+(next.reserve.length?' · '+next.reserve.length+' 站待安排':''))
 }}>{[2,3,4,5].map(p=><option key={p}>{p}</option>)}</select></label>}</div>
 <p className="muted">{city(t.to)?.tip||(t.discovered?.length?'按景点位置分组，可在下方调整游览顺序和日期。':t.loading?'正在通过维基百科查找周边景点…':t.wiki?'候选景点来自中文维基百科，请出发前核对。':'可从地图查找景点后手动添加，填写坐标即可参与距离排序。')}</p>
 <div className="dayTabs">{t.stops.map((_,i)=><button key={i} className={day===i?'on':''} onClick={()=>setDay(i)}>D{i+1} · {dateLabel(shift(t.start,i))} · {t.stops[i].filter(p=>!p.meal).length}站</button>)}</div>
 <div className="paceNote" aria-live="polite">当天 {pts.filter(p=>!p.meal).length} / {t.pace} 个景点 · 调整后优先排满当天，用餐另计。{rest.length?'还有 '+rest.length+' 个候选地点。':pts.filter(p=>!p.meal).length<t.pace?'候选景点已全部安排。':''}{undo&&undo.after===t.stops&&<button className="link" onClick={()=>{const {after,...prior}=undo;patch(prior);remember(null)}}>撤销重排</button>}</div>
 <div className="dayHead"><h4>{info.title}</h4><small>以下为建议当地时间，出发前请核对营业及预约时段。{info.note}</small></div>
 <div className={'routeGrid '+(pts.some(hasPos)?'withMap':'')}><div>
 {info.steps.map((step,i)=><div key={i} className="timeline">
  {i>0&&<div className="leg"><Navigation size={14}/><div><Chinese text={step.transfer} local/> {step.km!=null&&'直线约 '+step.km.toFixed(1)+' 公里。'} <a href={directions(pts.slice(i-1,i+1),t.to)} target="_blank" rel="noreferrer">分段导航 ↗</a></div></div>}
  <div className="timelineItem"><div className="time">{step.range}　约 {step.minutes} 分钟</div>
   <a className="station" target="_blank" rel="noreferrer" href={mapLink(t.to+' '+step.name)}><b>{i+1}</b><Chinese text={step.name} local={!step.source}/><ArrowUpRight size={15}/></a>
   <p><Chinese text={step.activity} local={!step.source||step.meal}/></p>
   {step.experience&&<a className="ideaLink" target="_blank" rel="noreferrer" href={cleanURL(step.experience.url)}>{step.experience.name} · <Chinese text={step.experience.title}/> ↗</a>}
   <div className="row wrapline refs">
    {step.source&&<a href={cleanURL(step.source[1])} target="_blank" rel="noreferrer"><Chinese text={step.source[0]}/> ↗</a>}
    {!step.meal&&<button onClick={()=>findTickets(step.name)}>查活动与门票</button>}
   </div>
  </div>
 </div>)}
 <details className="modify" open={!pts.length}><summary>编辑路线与增减景点</summary>
 {pts.map((p,i)=><div className="stop" key={i}><b>{i+1}</b><a target="_blank" rel="noreferrer" href={mapLink(t.to+' '+p.name)}><Chinese text={p.name} local={!p.source}/> <ArrowUpRight size={13}/></a><select aria-label="移到其他日期" value={day} onChange={e=>move(i,+e.target.value)}>{t.stops.map((_,j)=><option key={j} value={j}>D{j+1}</option>)}</select><button disabled={!i} onClick={()=>reorder(i,-1)} aria-label="上移"><ChevronUp size={17}/></button><button disabled={i===pts.length-1} onClick={()=>reorder(i,1)} aria-label="下移"><ChevronDown size={17}/></button><button onClick={()=>update(pts.filter((_,j)=>i!==j))} aria-label="移除"><X size={16}/></button></div>)}
 {!pts.length&&<p className="muted">这一天留作自由活动，可添加想去的地方。</p>}
 <form onSubmit={add} className="addStop"><input value={word} onChange={e=>type(e.target.value)} placeholder="添加景点或酒店" aria-label="景点名" required/><input value={coord} onChange={e=>setCoord(e.target.value)} placeholder="纬度,经度（选填）" aria-label="坐标"/><button className="round" aria-label="加入路线"><Plus size={18}/></button></form>
 {rest.length>0&&<div className="row wrapline">{rest.map(p=><button key={p.name} className="chip" onClick={()=>update([...pts,p])}>+ <Chinese text={p.name} local={!p.source}/></button>)}</div>}
 </details>
 <div className="routeActions"><a className="primary" href={directions(pts,t.to)} target="_blank" rel="noreferrer"><Navigation size={16}/>谷歌地图导航</a>{pts.filter(hasPos).length>=3&&<button className="outline" onClick={()=>{update(optimize(pts));notify('已按直线距离排序，无坐标地点排在最后')}}><Route size={16}/>优化顺序</button>}</div>
 <small>{pts.length>1&&pts.every(hasPos)?'直线合计 '+length(pts).toFixed(1)+' 公里。':''}仅有坐标的地点参与估算，实际路程和开放时间请另行核对。</small></div>
 <div className="mapSide"><MapView points={info.steps} city={t.to}/>{pts.some(hasPos)&&<small>点击编号看简介和照片，虚线表示游览顺序。</small>}
 {pts.length>0&&<div className="dayOutline">{pts.map((p,i)=><span key={i}>{i+1}. <Chinese text={p.name} local={!p.source}/></span>)}</div>}</div></div>
 </section>
}
function MarketReport({t}){
 const rows=[1,2,3].flatMap(kind=>Object.values(t.market?.[kind]||{}).flatMap(list=>
  list.filter(r=>(kind!==2||r.currency!=='CNY'||r.price>=10)&&(kind!==3||r.keyword===(t.keyword||''))).sort((a,b)=>Number(!!b.seller)-Number(!!a.seller)||a.price-b.price).slice(0,kind===2?15:3).map(r=>({...r,kind}))))
 return rows.length?<><h3>自动查价记录</h3><p>各平台最近返回的部分候选项目，仅供比较，选用后按确认的计价方式计入费用。</p>
 {rows.map((r,i)=><p key={i}>{categories[r.kind]} · <a href={cleanURL(r.url)}><Chinese text={r.name}/> ↗</a>{r.via&&'（经 '+platformCN(r.via)+(r.ad?' · 推广':'')+'）'} · <Chinese text={r.kind===1?flightTitle(r.title):r.title}/> · {r.price} {r.currency}（{r.basis}） · {new Date(r.at).toLocaleString('zh-CN')}</p>)}</>:null
}
function Report({t,fmt,dining,costs}){
 const selected=chosen(t)
 return <article className="report">
 <h2>{t.to} · {days(t)} 天旅行攻略</h2><p>{t.from} → {t.to}　{t.start} 至 {t.end}　{party(t)} · {t.rooms} 间房 · {days(t)-1} 晚</p>
 <CostBar report {...{t,costs,fmt}}/><h3>已选方案与预约</h3><p>已选 {selected.length} 项 · 已预约 {selected.filter(q=>q.booked).length} 项。{costs.lines[0].automatic&&'自动匹配的航班需另行确认。'}</p>
 {[1,2,3].map(k=><section key={k}><h4>{categories[k]}</h4>{selected.filter(q=>q.kind===k).map(q=><p key={q.id}>{q.kind===1&&(legOf(q)||'往返')+' '}{q.date} · <Chinese text={q.title} local/>　{fmt(total(q,t))}　{fareText(q,t,fmt)}　{q.booked?'已预约':'待预约'}　{q.url?<a href={q.url}><Chinese text={q.name} local/> ↗</a>:q.name}<br/>{q.memo}</p>)}{!selected.some(q=>q.kind===k)&&<p>尚未选择 · <a href={providers(t)[k][k===3?0:1].url}>去查询 ↗</a></p>}</section>)}
 <DiningReport {...{t,dining}}/>
 <MarketReport t={t}/>
 {(t.flightRoutes?.length>0||t.airRefs?.some(q=>q.at>Date.now()-86400000))&&<FlightRoutes t={t} routes={t.flightRoutes} report/>}
 <h3>每日行程</h3><p>{city(t.to)?.tip}</p>
 {t.stops.map((pts,i)=><section key={i}><h4>D{i+1}　{shift(t.start,i)}　<a href={directions(pts,t.to)}>地图导航 ↗</a></h4><p>{pts.map(p=>p.name).join(' → ')||'自由活动'}</p>{routeDay(t,i).steps.map((s,j)=><div key={j} className="reportStep">{s.transfer&&<p>转场建议　<Chinese text={s.transfer} local/> <a href={directions(pts.slice(j-1,j+1),t.to)}>分段导航 ↗</a></p>}<p><strong>{s.range}　<Chinese text={s.name} local={!s.source}/></strong>　约 {s.minutes} 分钟</p><p><Chinese text={s.activity} local={!s.source||s.meal}/> {s.experience&&<a href={cleanURL(s.experience.url)}><Chinese text={s.experience.name}/> · <Chinese text={s.experience.title}/> ↗　</a>}{s.source&&<a href={cleanURL(s.source[1])}><Chinese text={s.source[0]}/> ↗</a>}</p></div>)}<p>{routeDay(t,i).note}</p>{selected.filter(q=>q.date===shift(t.start,i)).map(q=><p key={q.id}>{q.booked?'已预约':'待预约'} · <Chinese text={q.title} local/> {q.memo}</p>)}</section>)}
 {t.notes&&<><h3>旅行备忘</h3><p>{t.notes}</p></>}
 {!!t.offers.length&&<><h3>比价明细</h3>{[...t.offers].sort((a,b)=>a.kind-b.kind||total(a,t)-total(b,t)).map(q=><p key={q.id}>{categories[q.kind]} · <Chinese text={q.name} local/> · <Chinese text={q.title} local/> · {q.original} {q.currency} / {units[q.kind===2&&stayCost(q,t).nightly?'night':q.unit]} · {q.reference||familyFare(q,t)?.estimated||q.kind===2&&stayCost(q,t).estimate?'暂估':'折合'} {fmt(total(q,t))} {q.selected?'✓ 已选':''}　{q.stamp}</p>)}</>}
 <h3>攻略与地图</h3>{t.clips?.map(v=><p key={v.url}><a href={cleanURL(v.url)}>{v.name} · {v.title} ↗</a>　播放 {v.views} · 点赞 {v.likes}　{v.summary}</p>)}{Object.entries(t.guides||{}).map(([name,rows])=>rows.slice(0,2).map((q,i)=><p key={name+i}><a href={cleanURL(q.url)}><Chinese text={name}/> · <Chinese text={q.title}/> ↗</a></p>))}{providers(t)[4].map(p=><a key={p.name} href={p.url}><Chinese text={p.name}/> ↗　</a>)}
 <p>Waygo · {isoNow()} · 费用总览区分估算与已选金额，参考价格会变动。行程中的时间为建议值。预约状态为个人记录，最终价格及预订以平台为准。路线按地点距离估算，请核对交通、开放时间和返程安排。</p>
 </article>
}
const isoNow=()=>new Date().toLocaleDateString('zh-CN')
function download(t){
 const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Waygo 旅行攻略</title><style>'+reportCSS+'</style>'+document.querySelector('.report').outerHTML+'</html>'
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=t.to+'旅行攻略-'+t.start+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export default function Workspace({t,mode,tab,patch,currency,rates,rateDate,notify,run,SearchBox,navigate}){
 const [quote,edit]=useState(),[editing,change]=useState(false),[draft,setDraft]=useState({...t}),[report,preview]=useState(false),[query,setQuery]=useState(''),[extension,ext]=useState(false)
 const groups=providers(t)
 const [results,collect]=useState([]),[searching,busy]=useState(false)
 function batch(k){
 busy(true);setTimeout(()=>busy(false),20000)
 collect(old=>old.filter(v=>v.kind!==k))
 window.postMessage({type:'waygo-open',trip:t.id,links:groups[k]},location.origin)
 notify('已请求批量查价，请在新标签页完成必要的日期确认或登录。')
 }
 const fmt=n=>new Intl.NumberFormat('zh-CN',{style:'currency',currency,maximumFractionDigits:2}).format(n*rates[currency])+'\u00a0'+currency
 const items=chosen(t),offers=t.offers.filter(q=>(!tab||q.kind===tab)&&(q.title+q.name).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.kind-b.kind||total(a,t)-total(b,t))
 useEffect(()=>{function receive(e){if(e.origin!==location.origin||e.source!==window)return
 const m=e.data;if(m?.type==='waygo-ready')ext(true)
 if(m?.type==='waygo-results'&&m.trip===t.id&&[1,2,3].includes(m.kind)&&Array.isArray(m.rows)){
 const p=groups[m.kind].find(v=>v.name===m.name)
 if(p)collect(old=>[...old.filter(v=>v.kind!==p.kind||v.name!==p.name),...m.rows.slice(0,12).filter(r=>Number.isFinite(r.price)&&r.price>0).map(r=>({...p,title:String(r.title).slice(0,105),price:r.price,currency:String(r.currency),text:String(r.text).slice(0,55)}))])
 }
 if(m?.type==='waygo-quote'&&m.trip===t.id&&[1,2,3].includes(m.kind)&&typeof m.title==='string'&&typeof m.url==='string'&&typeof m.name==='string'){
 edit({title:m.title.slice(0,140),name:m.name,kind:m.kind,price:Number(m.price)||'',currency:rates[m.currency]?m.currency:'CNY',url:cleanURL(m.url)})}}
 window.addEventListener('message',receive);window.postMessage({type:'waygo-hello'},location.origin);return()=>window.removeEventListener('message',receive)},[t.id,rates])
 const [,redraw]=useState(0)
 useEffect(()=>{const timer=setInterval(()=>redraw(n=>n+1),60000);return()=>clearInterval(timer)},[])
 const costs=budget(t,rates)
 function adopt(rows){
  if(rows.some(q=>q.at<=Date.now()-(q.reference?86400000:1800000)))return notify('报价已过期，请重新查价')
  const additions=rows.map(q=>({
   ...q,id:crypto.randomUUID(),selected:true,booked:false,url:cleanURL(q.url),sourceAt:q.at,
   stamp:new Date().toLocaleString('zh-CN'),date:q.date||t.start,memo:[q.basis,q.note].filter(Boolean).join(' · ')
  }))
  if(additions.some(q=>items.some(item=>conflicts(item,q))))return notify('已有同程方案，请在机票列表中选择替换')
  patch(current=>({offers:additions.reduce((offers,q)=>saveOffer(offers,q),current.offers)}))
  notify(rows.some(q=>q.reference)?'已计入往返预估费用，日期和税费待核':'已选用往返方案，未代订')
 }
 function setOffer(q,p){
  if(p.selected&&t.offers.some(o=>conflicts(o,{...q,...p})))return edit({...q,...p,price:q.original})
  patch({offers:t.offers.map(o=>o.id===q.id?{...o,...p}:o)})
 }
 function jump(k){
  mode(k);setQuery('')
  requestAnimationFrame(()=>document.getElementById('market-'+k)?.scrollIntoView({block:'start'}))
 }
 function search(v,k){change(false);run(criteria(v),k)}
 function findTickets(keyword){patch({keyword});mode(3);window.scrollTo(0,0)}
 const dining=useDining(t)
 const compare=tab<4
 return <div className="workspace"><div className="wrap">
 <button className="back" onClick={()=>navigate('home')}><ArrowLeft size={17}/>返回探索</button>
 <div className="row between wrapline summary"><div className="tripName">
  <h1>{t.from} <ArrowRight aria-label="前往" size={28}/> {t.to}</h1>
  <p><span><CalendarDays size={15}/>{t.start} 至 {t.end}</span><span>{days(t)} 天 {days(t)-1} 晚</span><span>{party(t)} · {t.rooms} 间房</span></p>
 </div><div className="row wrapline"><a className="platformLogin" href={accountsURL} target="_blank" rel="noreferrer">平台登录与验证 ↗</a><button className="outline" onClick={()=>change(!editing)}><SlidersHorizontal size={16}/>修改搜索</button><button className="primary small" onClick={()=>preview(true)}><ClipboardList size={17}/>生成攻略</button></div></div>
 {editing&&<><p className="muted">新条件将保存为独立行程，原行程保留在「我的行程」。</p><SearchBox compact value={draft} setValue={setDraft} {...{run:search,tab,setTab:mode}}/></>}
 <CostBar {...{t,costs,fmt,patch,adopt}} mode={jump}/>
 <div className="workTabs">{[...categories,'米其林餐厅'].map((n,k)=><button className={tab===k?'on':''} key={k} onClick={()=>{mode(k);setQuery('')}}>{k===4?'路线攻略':n}</button>)}</div>
 <div className="workGrid"><div className="blocks">
 {tab===4&&<Planner {...{t,patch,notify,findTickets}}/>}
 {tab===5&&<Dining {...{t,dining,patch,notify,mode}}/>}
 <LiveResults {...{t,tab,patch,edit,adopt,fmt,rates,batch,extension,searching,notify}}/>
 {compare&&(searching||results.length>0)&&<section className="box"><h3>平台候选报价</h3><p className="muted">{searching?'正在识别页面价格… ':''}候选项可能含原价、促销或单程价格，请核对来源、币种和税费后加入比价。</p>
 {results.filter(q=>!tab||tab===q.kind).map((q,i)=><div key={i} className="offer"><div><strong>{q.name} · {q.text}</strong><p>{q.title}</p></div><button className="chip" onClick={()=>{edit({...q,currency:rates[q.currency]?q.currency:'CNY'});if(!rates[q.currency])notify('币种未识别，请在保存前核对。')}}>核对报价</button></div>)}
 </section>}
 {compare&&<section className="box"><div className="row between wrapline"><h3>已保存报价</h3><input className="keyword" placeholder="筛选同款或平台" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <p className="muted">选用平台结果并确认计价方式后，系统按全程总价排序。</p>
 {offers.length?offers.map(q=><article key={q.id} className="offer"><div><strong><Chinese text={q.title} local/></strong><p>{categories[q.kind]}{q.kind===1?' · '+(legOf(q)||'往返')+(q.reference?' · 时刻表参考价':''):''} · <Chinese text={q.name} local/> · {q.original} {q.currency} / {units[q.kind===2&&stayCost(q,t).nightly?'night':q.unit]} {q.booked?'· 已预约':''}</p>{q.kind===1&&q.unit==='adult'&&<small>{fareText(q,t,fmt)}</small>}<small>{q.stamp} {q.url&&<a className="link" href={q.url} target="_blank" rel="noreferrer">去预订 ↗</a>}</small></div><div className="offerActions"><strong>{(q.reference||familyFare(q,t)?.estimated||q.kind===2&&stayCost(q,t).estimate)&&'暂估 '}{fmt(total(q,t))}</strong><div className="row"><button aria-label="编辑" onClick={()=>edit({...q,price:q.original})}><Edit3 size={16}/></button><button aria-label="删除" onClick={()=>{if(confirm('删除这条报价？'))patch({offers:t.offers.filter(x=>x.id!==q.id)})}}><Trash2 size={16}/></button><button className="chip" onClick={()=>q.booked?notify('请先在编辑中取消已预约标记'):setOffer(q,{selected:!q.selected})}>{q.selected?'✓ 已加入':'加入攻略'}</button></div></div></article>):<button className="outline" onClick={()=>edit({kind:tab||1})}><Plus size={16}/>补录报价</button>}
 {offers.length>0&&<button className="link" onClick={()=>edit({kind:tab||1})}>补录报价</button>}
 <details><summary>浏览器查价助手</summary><p className="muted">若原站需要登录，可安装<a className="link" href="./waygo-helper.zip" download>查价助手</a>，在 Chrome 或 Edge 的扩展程序开发者模式中加载解压后的目录。刷新本站，在平台状态中使用扩展查询。</p></details>
 </section>}
 {tab===0&&<Dining {...{t,dining,patch,notify,mode}} preview/>}
 {compare&&<Planner {...{t,patch,notify,findTickets}}/>}
 </div>
 <aside className="blocks"><section className="box budget"><h3>{costs.estimated?'行程预估费用':'行程费用'}{costs.missing.length>0&&costs.amount!=null?' · 部分':''}</h3><div className="big">{costs.amount!=null?fmt(costs.amount):'待选方案'}</div><small>已选 {items.length} 项 · 已预约 {items.filter(q=>q.booked).length} 项</small>
 {costs.lines.map(q=><button className="row between subtotal" key={q.kind} onClick={()=>jump(q.kind)}>{q.kind===1?'往返机票':q.name}<span>{q.value!=null?fmt(q.value):q.pending?q.pending+'待补价':'去比价 ›'}</span></button>)}
 {costs.extra.filter(q=>q.value!=null).map(q=><div className="row between subtotal" key={q.name}>{q.name}<span>{fmt(q.value)}</span></div>)}
 {costs.lines[0].legs.map(leg=>leg.value!=null&&<small key={leg.direction}>{leg.direction} · {fmt(leg.value)}{leg.automatic?' · 自动匹配':''}</small>)}
 <small>总价按 {travelers(t)} 人、{t.rooms} 间、{days(t)-1} 晚计算。{rateDate?'汇率参考 汇率数据 Frankfurter · '+rateDate:'未加载在线汇率，外币报价需核对汇率。'}</small>
 <button className="primary" onClick={()=>preview(true)}>查看攻略汇报 <ArrowUpRight size={17}/></button></section>
 <section className="box"><h3>旅行备忘</h3><textarea value={t.notes} onChange={e=>patch({notes:e.target.value})} placeholder="记录餐厅、交通、行李清单…"/><small>自动保存在本机，随攻略一起导出</small></section>
 <Clips {...{t,patch}} links={groups[4].filter(p=>['去哪儿网','抖音','小红书','Instagram','Google Maps'].includes(p.name))}/></aside></div></div>
 {quote&&<Quote {...{t,patch,rates,notify,init:quote,close:()=>edit(null)}}/>}
 {report&&<Modal title="攻略汇报" close={()=>preview(false)}><div className="row reportTools"><button className="primary small" onClick={()=>download(t)}><Download size={16}/>下载攻略</button><button className="outline" onClick={()=>window.print()}><Printer size={16}/>打印 / PDF</button></div><Report t={t} costs={costs} fmt={fmt} dining={dining}/></Modal>}
 </div>
}
