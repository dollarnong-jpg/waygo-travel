import MenuPrice from './MenuPrice'
import {menuPrice,bands} from './mealPrices'
import DiningMap from './DiningMap'
import Chinese from './Chinese'
import React,{useEffect,useState} from 'react'
import {Utensils,ArrowUpRight} from 'lucide-react'
import {mapLink,shift,dateLabel,hasPos} from './core'
import {restaurantArea,restaurantRows,cuisineName,award,details,dinner} from './meals'
import './dining.css'

const files=import.meta.glob('./dining/*.json')
const source='https://github.com/ngshiheng/michelin-my-maps'
const searchGuide=to=>'https://www.google.com/search?q='+encodeURIComponent('site:guide.michelin.com '+to+' restaurants')
export function useDining(t){
 const [data,set]=useState({}),[attempt,retry]=useState(0)
 const anchor=t.discovered?.find(hasPos)||t.wiki?.find(hasPos)
 useEffect(()=>{
  let gone=false
  async function load(){
   const {default:{date,locations}}=await import('./dining-index.json')
   const area=restaurantArea(t.to,locations,anchor)
   const keys=[...new Set(area.areas.map(a=>a.file))]
   const tiles=await Promise.all(keys.map(async key=>[key,(await files['./dining/'+key+'.json']()).default]))
   if(!gone)set({date,rows:restaurantRows(area,Object.fromEntries(tiles))})
  }
  set({})
  load().catch(()=>{if(!gone)set({error:true})})
  return()=>{gone=true}
 },[t.to,anchor?.lat,anchor?.lng,attempt])
 return {...data,reload:()=>retry(v=>v+1)}
}
function Source({date,to}){
 return <p className="muted">名单版本 {date} · <a href={source} target="_blank" rel="noreferrer">数据来源 ↗</a>　<a href={searchGuide(to)} target="_blank" rel="noreferrer">查米其林官网 ↗</a><br/>$ 越多代表相对价位越高。星级、营业时间和订座请以餐厅及指南最新信息为准。</p>
}
export function DiningReport({t,dining}){
 const planned=t.stops.flatMap((d,i)=>d.filter(p=>p.meal).map(r=>({...r,day:i+1})))
 const picks=(dining.rows||[]).filter(r=>!planned.some(p=>p.url===r.url)).slice(0,5)
 if(!planned.length&&!picks.length)return null
 return <section><h3>米其林餐厅</h3>
  {planned.map(r=><p key={r.url}>D{r.day} · <a href={r.url}><Chinese text={r.name}/> ↗</a>　{r.info}　<MenuPrice r={r}/> · 计划用餐，未代订 · 名单 {r.guideDate}</p>)}
  {picks.length>0&&<><h4>其他候选</h4>{picks.map(r=><p key={r.url}><a href={r.url}><Chinese text={r.name}/> ↗</a>　{details(r)}　<MenuPrice r={r}/> · {r.local?'':'周边 · '}<Chinese text={r.location}/>　<a href={mapLink(r.name+' '+r.address)}>地图 ↗</a></p>)}</>}
  <Source date={dining.date||planned[0]?.guideDate} to={t.to}/>
 </section>
}
export default function Dining({t,dining,patch,notify,mode,preview}){
 const [category,choose]=useState('all'),[q,type]=useState(''),[day,pick]=useState(0),[size,more]=useState(10)
 const {rows=[],error,date,reload}=dining
 const [focus,locate]=useState('')
 const planned=r=>t.stops.findIndex(d=>d.some(p=>p.meal&&p.url===r.url))
 const [band,setBand]=useState('all')
 const [scope,scopeTo]=useState('all')
 const found=rows.filter(r=>(band==='all'||(band==='menu'?menuPrice(r):String(r.level)===band))&&(scope==='all'||scope==='city'&&r.local||scope==='around'&&!r.local)&&(category==='all'||category==='stars'&&r.tier>0||category==='green'&&r.green||category===String(r.tier))&&[r.name,r.cuisine,cuisineName(r.cuisine),r.address,r.location].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 function toggle(r,scheduled){
  const stops=t.stops.map((points,i)=>scheduled>=0?points.filter(p=>!(p.meal&&p.url===r.url)):i===day?[...points,dinner(r,date)]:points)
  patch({stops})
  notify(scheduled>=0?'已从行程移除':'已加入第 '+(day+1)+' 天，可在路线攻略调整顺序')
 }
 const count=rows.filter(r=>r.local).length
 return <section className="box food">
  <div className="row between wrapline"><h3><Utensils size={19}/> 米其林餐厅</h3>
   {preview?<button className="link" onClick={()=>mode(5)}>{date?'查看全部 '+rows.length+' 家':'查看名单'} ›</button>:<a className="link" href="https://guide.michelin.com/" target="_blank" rel="noreferrer">米其林指南 ↗</a>}
  </div>
  {error?<button className="link" onClick={reload}>名单未加载，点击重试</button>:!date?<p className="muted">正在匹配目的地餐厅…</p>:<>
   {!!rows.length&&<p className="muted">{t.to} · 同城 {count} 家{rows.length>count?' · 周边 25 公里内另有 '+(rows.length-count)+' 家':''} · 共 {rows.filter(r=>r.tier>0).length} 家星级 · 名单 {date}</p>}
   {rows.length>0&&<div className="foodFilters">
    {!preview&&<>
    <input placeholder="搜餐厅、菜系或地址" aria-label="搜餐厅、菜系或地址" value={q} onChange={e=>{type(e.target.value);more(10);locate('')}}/>
    {!!count&&rows.length>count&&<select aria-label="餐厅范围" value={scope} onChange={e=>{scopeTo(e.target.value);more(10);locate('')}}><option value="all">全部区域</option><option value="city">只看同城</option><option value="around">只看周边</option></select>}
    <select aria-label="米其林评级"  value={category} onChange={e=>{choose(e.target.value);more(10);locate('')}}>
     <option value="all">全部评级</option><option value="stars">所有星级</option>
     {[3,2,1,0,-1].map(i=><option key={i} value={i}>{award(i)}</option>)}<option value="green">绿星</option>
    </select>
    </>}
    <select aria-label="餐厅价位" value={band} onChange={e=>{setBand(e.target.value);more(10);locate('')}}>
     <option value="all">全部价位</option>
     {rows.some(menuPrice)&&<option value="menu">有菜单价格</option>}
     {bands.map((v,i)=>rows.some(r=>r.level===i)&&<option key={i} value={i}>{v}</option>)}
    </select>
    <select aria-label="用餐日期"  value={day} onChange={e=>pick(+e.target.value)}>{t.stops.map((_,i)=><option key={i} value={i}>D{i+1} · {dateLabel(shift(t.start,i))}</option>)}</select>
   </div>}
   {!!found.length&&<DiningMap rows={found} focus={focus} pick={locate} planned={planned} add={toggle} day={day}/>}
   {!preview&&!!found.length&&<small>符合条件的餐厅共 {found.length} 家，距离从市中心或行程地标估算。</small>}
   {found.slice(0,preview?3:size).map(r=>{
    const scheduled=planned(r)
    return <article key={r.url}>
     <div className="row between wrapline"><a className="foodName" href={r.url} target="_blank" rel="noreferrer"><Chinese text={r.name} hint="餐厅名称"/> <ArrowUpRight size={14}/></a>
     <strong className={r.tier>0?'red':''}>{award(r.tier)}{r.green?' · 绿星':''}</strong></div>
     <p><Chinese text={r.cuisine} cn={cuisineName(r.cuisine)!==r.cuisine?cuisineName(r.cuisine):''}/>　<MenuPrice r={r}/>{r.km!==null?'　距参考点直线约 '+r.km.toFixed(1)+' 公里':''}</p>
     <small>{!r.local&&'周边 · '}<Chinese text={r.address||r.location} hint="餐厅地址"/></small>
     <div className="row between"><a href={mapLink(r.name+' '+r.address)} target="_blank" rel="noreferrer">地图导航 ↗</a>
      {hasPos(r)&&<button className="link" onClick={()=>{locate(r.url);document.querySelector('.mealMap')?.scrollIntoView({block:'center'})}}>图上定位</button>}
      {preview?<button className="link" onClick={()=>mode(5)}>安排用餐 ›</button>:<button className="chip" onClick={()=>toggle(r,scheduled)}>{scheduled>=0?'已加入 D'+(scheduled+1)+' · 移除':'+ 加入 D'+(day+1)}</button>}</div>
    </article>
   })}
   {!found.length&&<p className="muted">{rows.length?'没有符合筛选条件的餐厅。':'当前名单未匹配到当地餐厅，可能尚未覆盖该地。可通过官网核对。'}</p>}
   {!preview&&found.length>size&&<button className="link" onClick={()=>more(size+20)}>继续查看 · 剩余 {found.length-size} 家</button>}
   <Source {...{date,to:t.to}}/>
  </>}
 </section>
}
