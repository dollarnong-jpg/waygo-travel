import React,{useState,useEffect,useRef} from 'react'
import {ArrowLeft,ArrowUpRight,ChevronDown,ChevronUp,Check,CirclePlus,Download,Edit3,MapPin,Plus,Printer,Route,Trash2,X,Navigation,SlidersHorizontal,ClipboardList,RefreshCw,Globe,CalendarDays,ExternalLink} from 'lucide-react'
import {city,iata} from './places'
import {categories,days,providers,total,chosen,units,cleanURL,hasPos,plan,optimize,length,directions,mapLink,shift,dateLabel} from './core'
import 'leaflet/dist/leaflet.css'
import './workspace.css'

function Modal({title,close,children}){
 const dialog=useRef()
 useEffect(()=>{dialog.current.showModal()},[])
 return <dialog ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}><div className="modal"><div className="row between"><h3>{title}</h3><button className="round" aria-label="关闭" onClick={close}><X size={19}/></button></div>{children}</div></dialog>
}
function Quote({init,t,close,patch,rates,notify}){
 const [q,set]=useState({kind:1,name:'',title:'',unit:'all',selected:false,booked:false,price:'',date:t.start,url:'',currency:'CNY',memo:'',...init})
 const field=k=>({value:q[k],onChange:e=>set({...q,[k]:e.target.value})})
 function submit(e){
 e.preventDefault()
 if(!q.name.trim()||!q.title.trim()||q.url&&!cleanURL(q.url)||!rates[q.currency])return notify('请检查平台、项目、汇率和链接')
 const item={...q,id:q.id||crypto.randomUUID(),name:q.name.trim(),title:q.title.trim(),url:cleanURL(q.url),price:Number(q.price)/rates[q.currency],original:Number(q.price),rate:rates[q.currency],stamp:new Date().toLocaleString('zh-CN')}
 patch({offers:[...t.offers.filter(o=>o.id!==item.id),item]});notify('已保存报价');close()
 }
 return <Modal title={q.id?'编辑报价与预约':'添加平台报价'} close={close}><form className="editor" onSubmit={submit}>
 <label>类别<select value={q.kind} onChange={e=>set({...q,kind:+e.target.value,unit:'all'})}>{[1,2,3].map(i=><option key={i} value={i}>{categories[i]}</option>)}</select></label>
 <label>报价来源<input required {...field('name')} placeholder="平台名称" list="platforms"/><datalist id="platforms">{providers(t)[q.kind].map(p=><option key={p.name}>{p.name}</option>)}</datalist></label>
 <label className="full">项目名称<input required {...field('title')} placeholder={['','航班号、舱位及行李条件','酒店名、房型及退订条件','景点名、票种与入场时间'][q.kind]}/></label>
 <label>含税金额<input type="number" min="0" max="100000000" step=".01" required {...field('price')}/></label>
 <label>币种<select {...field('currency')}>{[...new Set([...Object.keys(rates),q.currency])].map(c=><option key={c}>{c}</option>)}</select></label>
 <label>计价方式<select {...field('unit')}>{Object.entries(units).filter(([k])=>k==='all'||(q.kind===2?k==='night':k==='person')).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <label>使用日期<input type="date" min={t.start} max={t.end} required {...field('date')}/></label>
 <label className="full">预订链接<input type="url" {...field('url')} placeholder="https://…"/></label>
 <label className="full">预约备注<input {...field('memo')} placeholder="出发时间、地址、取消政策等（选填）"/></label>
 <label className="check"><input type="checkbox" checked={q.selected} disabled={q.booked} onChange={()=>set({...q,selected:!q.selected})}/>加入攻略</label>
 <label className="check"><input type="checkbox" checked={q.booked} onChange={()=>set({...q,booked:!q.booked,selected:true})}/>已在平台预约</label>
 <small className="full">仅记录已完成的预约，不代下单。请勿填写证件号或付款信息。</small>
 <button className="primary full">保存报价</button></form></Modal>
}
function MapView({points}){
 const el=useRef()
 useEffect(()=>{let map,ended=false
 if(!points.some(hasPos))return
 import('leaflet').then(({default:L})=>{
 if(ended)return
 map=L.map(el.current,{scrollWheelZoom:false,attributionControl:true})
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
 let coords=[]
 points.forEach((p,i)=>{if(!hasPos(p))return
 const pos=[p.lat,p.lng];coords.push(pos)
 const label=document.createElement('span');label.textContent=p.name
 L.marker(pos,{icon:L.divIcon({className:'marker',html:String(i+1),iconSize:[29,29]})}).addTo(map).bindTooltip(label)
 })
 L.polyline(coords,{color:'#0578ee',weight:3,dashArray:'6 7'}).addTo(map)
 map.fitBounds(coords,{padding:[34,34],maxZoom:15})
 })
 return()=>{ended=true;map?.remove()}
 },[points])
 if(!points.some(hasPos))return null
 return <div className="map" ref={el}/>
}
function Planner({t,patch,notify}){
 const [day,setDay]=useState(0),[word,type]=useState(''),[coord,setCoord]=useState('')
 const pts=t.stops[day],catalog=city(t.to)?.points||t.wiki||[],rest=catalog.filter(p=>!t.stops.flat().some(s=>s.name===p.name))
 function update(next){patch({stops:t.stops.map((v,i)=>i===day?next:v),edited:true})}
 function add(e){e.preventDefault();const name=word.trim();if(!name)return
 let [lat,lng]=coord.split(/[,， ]+/).map(Number)
 if(coord&&(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180))return notify('请填写有效的纬度和经度')
 update([...pts,catalog.find(c=>c.name===name)||(coord?{name,lat,lng}:{name})]);type('');setCoord('')
 }
 function reorder(i,k){const a=[...pts];a.splice(i+k,0,a.splice(i,1)[0]);update(a)}
 function move(i,d){const stops=t.stops.map(a=>[...a]);stops[d].push(...stops[day].splice(i,1));patch({stops,edited:true})}
 return <section className="box planner">
 <div className="row between wrapline"><h3>每日路线</h3>{catalog.length>0&&<label>每日景点上限 <select value={t.pace} onChange={e=>{if(t.edited&&!confirm('按景点库重新规划，将替换手动调整的路线，是否继续？'))return;const pace=+e.target.value;patch({pace,stops:plan(catalog,days(t),pace),edited:false});setDay(0)}}>{[2,3,4,5].map(p=><option key={p}>{p}</option>)}</select></label>}</div>
 <p className="muted">{city(t.to)?.tip||(t.loading?'正在通过维基百科查找周边景点…':t.wiki?'候选景点来自中文维基百科，请出发前核对。':'可从地图查找景点后手动添加，填写坐标即可参与距离排序。')}</p>
 <div className="dayTabs">{t.stops.map((_,i)=><button key={i} className={day===i?'on':''} onClick={()=>setDay(i)}>D{i+1} · {dateLabel(shift(t.start,i))}</button>)}</div>
 <div className={'routeGrid '+(pts.some(hasPos)?'withMap':'')}><div>
 {pts.map((p,i)=><div className="stop" key={i}><b>{i+1}</b><a target="_blank" rel="noreferrer" href={mapLink(t.to+' '+p.name)}>{p.name} <ArrowUpRight size={13}/></a><select aria-label="移到其他日期" value={day} onChange={e=>move(i,+e.target.value)}>{t.stops.map((_,j)=><option key={j} value={j}>D{j+1}</option>)}</select><button disabled={!i} onClick={()=>reorder(i,-1)} aria-label="上移"><ChevronUp size={17}/></button><button disabled={i===pts.length-1} onClick={()=>reorder(i,1)} aria-label="下移"><ChevronDown size={17}/></button><button onClick={()=>update(pts.filter((_,j)=>i!==j))} aria-label="移除"><X size={16}/></button></div>)}
 {!pts.length&&<p className="muted">这一天留作自由活动，可添加想去的地方。</p>}
 <form onSubmit={add} className="addStop"><input value={word} onChange={e=>type(e.target.value)} placeholder="添加景点或酒店" aria-label="景点名" required/><input value={coord} onChange={e=>setCoord(e.target.value)} placeholder="纬度,经度（选填）" aria-label="坐标"/><button className="round" aria-label="加入路线"><Plus size={18}/></button></form>
 {rest.length>0&&<div className="row wrapline">{rest.map(p=><button key={p.name} className="chip" onClick={()=>update([...pts,p])}>+ {p.name}</button>)}</div>}
 <div className="row wrapline" style={{marginTop:16}}><a className="link" href={directions(pts,t.to)} target="_blank" rel="noreferrer"><Navigation size={16}/>Google Maps 导航</a>{pts.filter(hasPos).length>=3&&<button className="link" onClick={()=>{update(optimize(pts));notify('已按直线距离排序，无坐标地点排在最后')}}><Route size={16}/>优化顺序</button>}</div>
 <small>{pts.length>1&&pts.every(hasPos)?'直线合计 '+length(pts).toFixed(1)+' 公里。':''}仅有坐标的地点参与估算，实际路程和开放时间请另行核对。</small></div>
 <MapView points={pts}/></div>
 </section>
}
function Report({t,fmt}){
 const selected=chosen(t),totalSelected=selected.reduce((v,q)=>v+total(q,t),0)
 return <article className="report">
 <h2>{t.to} · {days(t)} 天旅行攻略</h2><p>{t.from} → {t.to}　{t.start} 至 {t.end}　{t.people} 位成人 · {t.rooms} 间房 · {days(t)-1} 晚</p>
 <h3>预算与预约</h3><p>已选项目合计　<strong>{selected.length?fmt(totalSelected):'待补充'}</strong>　已预约 {selected.filter(q=>q.booked).length} / {selected.length} 项</p>
 {[1,2,3].map(k=><section key={k}><h4>{categories[k]}</h4>{selected.filter(q=>q.kind===k).map(q=><p key={q.id}>{q.date} · {q.title}　{fmt(total(q,t))}　{q.booked?'已预约':'待预约'}　{q.url?<a href={q.url}>{q.name} ↗</a>:q.name}<br/>{q.memo}</p>)}{!selected.some(q=>q.kind===k)&&<p>尚未选择 · <a href={providers(t)[k][0].url}>去查询 ↗</a></p>}</section>)}
 <h3>每日行程</h3><p>{city(t.to)?.tip}</p>
 {t.stops.map((pts,i)=><section key={i}><h4>D{i+1}　{shift(t.start,i)}　<a href={directions(pts,t.to)}>地图导航 ↗</a></h4><p>{pts.map(p=>p.name).join(' → ')||'自由活动'}</p>{selected.filter(q=>q.date===shift(t.start,i)).map(q=><p key={q.id}>{q.booked?'已预约':'待预约'} · {q.title} {q.memo}</p>)}</section>)}
 {t.notes&&<><h3>旅行备忘</h3><p>{t.notes}</p></>}
 {!!t.offers.length&&<><h3>比价明细</h3>{[...t.offers].sort((a,b)=>a.kind-b.kind||total(a,t)-total(b,t)).map(q=><p key={q.id}>{categories[q.kind]} · {q.name} · {q.title} · {q.original} {q.currency} / {units[q.unit]} · 折合 {fmt(total(q,t))} {q.selected?'✓ 已选':''}　{q.stamp}</p>)}</>}
 <h3>攻略与地图</h3>{providers(t)[4].map(p=><a key={p.name} href={p.url}>{p.name} ↗　</a>)}
 <p>Waygo · {isoNow()} · 价格由用户录入，仅合计已选项目。预约状态为个人记录，最终价格及预订以平台为准。路线按地点距离估算，请核对交通、开放时间和返程安排。</p>
 </article>
}
const isoNow=()=>new Date().toLocaleDateString('zh-CN')
function download(t){
 const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Waygo 旅行攻略</title><style>body{font:16px/1.7 system-ui;color:#1d2633;margin:5% auto;max-width:780px;padding:0 22px}section{break-inside:avoid;border-bottom:1px solid #eee;padding:10px 0}h4,p{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}h3{margin-top:32px;color:#065fc2}a{color:#0072df;text-decoration:none}</style>'+document.querySelector('.report').outerHTML+'</html>'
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
 const fmt=n=>new Intl.NumberFormat('zh-CN',{style:'currency',currency,maximumFractionDigits:2}).format(n*rates[currency])+' '+currency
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
 function setOffer(q,p){patch({offers:t.offers.map(o=>o.id===q.id?{...o,...p}:o)})}
 function search(v,k){change(false);const {from,to,start,end,people,rooms}=v;run({from,to,start,end,people,rooms},k)}
 const compare=tab!==4
 return <div className="workspace"><div className="wrap">
 <button className="back" onClick={()=>navigate('home')}><ArrowLeft size={17}/>返回探索</button>
 <div className="row between wrapline summary"><div><h1>{t.from} → {t.to}</h1><p>{t.start} 至 {t.end}　{days(t)} 天 {days(t)-1} 晚　{t.people} 成人 · {t.rooms} 间房</p></div><div className="row"><button className="outline" onClick={()=>change(!editing)}><SlidersHorizontal size={16}/>修改搜索</button><button className="primary small" onClick={()=>preview(true)}><ClipboardList size={17}/>生成攻略</button></div></div>
 {editing&&<><p className="muted">新条件将保存为独立行程，原行程保留在「我的行程」。</p><SearchBox compact value={draft} setValue={setDraft} {...{run:search,tab,setTab:mode}}/></>}
 <div className="workTabs">{categories.map((n,k)=><button className={tab===k?'on':''} key={k} onClick={()=>{mode(k);setQuery('')}}>{k===4?'路线攻略':n}</button>)}</div>
 <div className="workGrid"><div className="blocks">
 {!compare&&<Planner {...{t,patch,notify}}/>}
 <section className="box"><div className="row between wrapline"><h3>{compare?'跨平台查询':'攻略灵感'}</h3>{compare&&<button className="link" onClick={()=>edit({kind:tab||1})}><CirclePlus size={17}/>添加报价</button>}</div>
 {compare&&<p className="muted">点击平台查价，再用旁边的 ＋ 录入含税价格。平台可能要求登录或重新选择日期，本站未连接实时库存。</p>}
 {(tab?[tab]:[1,2,3]).map(k=><div key={k} className="group">
 <div className="row between wrapline"><h4>{categories[k]}{k===1&&iata(t.from)&&iata(t.to)?' · '+iata(t.from)+' ⇄ '+iata(t.to):''}</h4>{k===3&&<input className="keyword" placeholder="指定景点名称" value={t.keyword||''} onChange={e=>patch({keyword:e.target.value})}/>}
 {extension&&k<4&&<button className="link" disabled={searching} onClick={()=>batch(k)}>一键查询本组 ↗</button>}</div>
 <div className="providers">{groups[k].map(p=><div key={p.name}><a target="_blank" rel="noreferrer" href={p.url} onClick={()=>window.postMessage({type:'waygo-source',trip:t.id,link:p},location.origin)}>{p.name}<ArrowUpRight size={15}/></a>{k!==4&&<button aria-label={'添加'+p.name+categories[k]+'报价'} onClick={()=>edit({...p,title:k===3?t.keyword||'':''})}><Plus size={16}/></button>}</div>)}</div>
 </div>)}
 {compare&&<details><summary>{extension?'查价助手已连接':'批量查询与报价采集'}</summary><p className="muted">桌面 Chrome / Edge 可下载<a className="link" href="./waygo-helper.zip" download>查价助手</a>。解压后，在扩展程序的开发者模式中加载已解压的文件夹，刷新本站。点击一键查询打开同组平台。扩展会在这些查询标签页查找可见报价，回传候选项。未识别时可选中一个价格，点扩展图标传回。请核对币种和计价方式后保存。</p></details>}</section>
 {compare&&(searching||results.length>0)&&<section className="box"><h3>平台候选报价</h3><p className="muted">{searching?'正在识别页面价格… ':''}候选项可能含原价、促销或单程价格，请核对来源、币种和税费后加入比价。</p>
 {results.filter(q=>!tab||tab===q.kind).map((q,i)=><div key={i} className="offer"><div><strong>{q.name} · {q.text}</strong><p>{q.title}</p></div><button className="chip" onClick={()=>{edit({...q,currency:rates[q.currency]?q.currency:'CNY'});if(!rates[q.currency])notify('币种未识别，请在保存前核对。')}}>核对报价</button></div>)}
 </section>}
 {compare&&<section className="box"><div className="row between wrapline"><h3>报价对比</h3><input className="keyword" placeholder="筛选同款或平台" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <p className="muted">同类按全程总价从低到高排列。请核对航班、房型、退改条件及税费后再选。</p>
 {offers.length?offers.map(q=><article key={q.id} className="offer"><div><strong>{q.title}</strong><p>{categories[q.kind]} · {q.name} · {q.original} {q.currency} / {units[q.unit]} {q.booked?'· 已预约':''}</p><small>{q.stamp} {q.url&&<a className="link" href={q.url} target="_blank" rel="noreferrer">去预订 ↗</a>}</small></div><div className="offerActions"><strong>{fmt(total(q,t))}</strong><div className="row"><button aria-label="编辑" onClick={()=>edit({...q,price:q.original})}><Edit3 size={16}/></button><button aria-label="删除" onClick={()=>{if(confirm('删除这条报价？'))patch({offers:t.offers.filter(x=>x.id!==q.id)})}}><Trash2 size={16}/></button><button className="chip" onClick={()=>q.booked?notify('请先在编辑中取消已预约标记'):setOffer(q,{selected:!q.selected})}>{q.selected?'✓ 已加入':'加入攻略'}</button></div></div></article>):<button className="outline" onClick={()=>edit({kind:tab||1})}><Plus size={16}/>添加报价</button>}
 </section>}
 {compare&&<Planner {...{t,patch,notify}}/>}
 </div>
 <aside className="blocks"><section className="box budget"><h3>行程预算</h3><div className="big">{items.length?fmt(items.reduce((n,q)=>n+total(q,t),0)):'待添加报价'}</div><small>已选 {items.length} 项 · 已预约 {items.filter(q=>q.booked).length} 项</small>
 {[1,2,3].map(k=>{const a=items.filter(q=>q.kind===k);return <button className="row between subtotal" key={k} onClick={()=>mode(k)}>{categories[k]}<span>{a.length?fmt(a.reduce((n,q)=>n+total(q,t),0)):'去比价 ›'}</span></button>})}
 <small>总价按 {t.people} 人、{t.rooms} 间、{days(t)-1} 晚计算。{rateDate?'汇率参考 Frankfurter · '+rateDate:'未加载在线汇率，仅支持人民币。'}</small>
 <button className="primary" onClick={()=>preview(true)}>查看攻略汇报 <ArrowUpRight size={17}/></button></section>
 <section className="box"><h3>旅行备忘</h3><textarea value={t.notes} onChange={e=>patch({notes:e.target.value})} placeholder="记录餐厅、交通、行李清单…"/><small>自动保存在本机，随攻略一起导出</small></section>
 {compare&&<section className="box"><h3>攻略与地图</h3>{groups[4].slice(0,3).map(p=><a className="row between subtotal" key={p.name} href={p.url} target="_blank" rel="noreferrer">{p.name}<ExternalLink size={15}/></a>)}</section>}</aside></div></div>
 {quote&&<Quote {...{t,patch,rates,notify,init:quote,close:()=>edit(null)}}/>}
 {report&&<Modal title="攻略汇报" close={()=>preview(false)}><div className="row reportTools"><button className="primary small" onClick={()=>download(t)}><Download size={16}/>下载攻略</button><button className="outline" onClick={()=>window.print()}><Printer size={16}/>打印 / PDF</button></div><Report t={t} fmt={fmt}/></Modal>}
 </div>
}
