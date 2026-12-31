import {basemap,BasemapCredit} from './Basemap'
import React,{useEffect,useRef,useState} from 'react'
import {media} from './Clips'
import {total,hasPos,mapLink,cleanURL} from './core'
import Chinese from './Chinese'
import {Map, List} from 'lucide-react'

export default function StayMap({t,hotels,fmt,rates,select,history=false,shown,toggle}){
 const [locations,set]=useState({}),[focus,pick]=useState('')
 const root=useRef(),map=useRef(),pinLayer=useRef(),[ready,init]=useState(false)
 const titles=hotels.map(arr=>arr[0].title)
 const key=JSON.stringify(titles)
 const list=hotels.map(arr=>{
  const q=arr[0],pos=arr.find(hasPos)||locations[q.title]
  const price=rates[q.currency]?fmt(q.price/rates[q.currency]):q.price+' '+q.currency
  return {arr,q,pos,price,unit:q.unit==='night'?'晚':'全程'}
 })
 const mapped=list.filter(r=>hasPos(r.pos))
 const pending=list.filter(r=>r.pos===undefined).length
 const selected=mapped.find(v=>v.q.title===focus)
 useEffect(()=>{
  if(!shown)return
  const ctrl=new AbortController()
  const pool=list.values()
  async function run(){
   for(const {q,pos} of pool){
    if(ctrl.signal.aborted)return
    if(pos!==undefined)continue
    try{
     const r=await media('hotel',t.to,q.title,ctrl.signal)
     if(!ctrl.signal.aborted)set(prev=>({...prev,[q.title]:r.rows[0]||null}))
    }catch{if(!ctrl.signal.aborted)set(prev=>({...prev,[q.title]:null}))}
   }
  }
  run();run()
  return()=>ctrl.abort()
 },[key,shown,t.to])
 useEffect(()=>{
  if(!shown)return
  let gone=false,observer
  import('leaflet').then(({default:L})=>{
   if(gone)return
   const m=L.map(root.current,{scrollWheelZoom:false,zoomControl:false,zoomAnimation:false,attributionControl:false,maxZoom:18})
   L.control.zoom({zoomInTitle:'放大',zoomOutTitle:'缩小'}).addTo(m)
   basemap(L,m)
   map.current={L,m}
   pinLayer.current=L.layerGroup().addTo(m)
   observer=new ResizeObserver(()=>{if(!gone)m.invalidateSize()})
   observer.observe(root.current)
   init(true)
  })
  return()=>{gone=true;observer?.disconnect();map.current?.m.remove();map.current=null;init(false)}
 },[shown])
 const coords=pos=>[pos.lat,pos.lng]
 function fit(){if(mapped.length)map.current?.m.fitBounds(mapped.map(v=>coords(v.pos)),{maxZoom:15,padding:[48,40],animate:false})}
 function choose(v){pick(v.q.title);map.current?.m.setView(coords(v.pos),16,{animate:false})}
 const pins=JSON.stringify(mapped.map(v=>[v.q.title,v.price,v.unit,v.pos.lat,v.pos.lng]))
 useEffect(()=>{
  if(!ready||!map.current||!mapped.length)return
  const {L}=map.current
  const layer=pinLayer.current.clearLayers()
  map.current.m.invalidateSize()
  for(const v of mapped.slice().reverse()){
   const el=document.createElement('b')
   el.textContent=v.price.replace(/\.00(?= |$)/,'').replace(/ CNY$/,'')+'/'+v.unit
   const current=v.q.title===focus
   L.marker(coords(v.pos),{icon:L.divIcon({className:'stayPin'+(current?' current':''),html:el,iconSize:[92,30]}),title:v.q.title+' · '+v.price,alt:v.q.title,zIndexOffset:current?2000:0}).on('click',()=>choose(v)).addTo(layer)
  }
  if(!selected)fit()
 },[ready,pins,focus])
 return <div className="stayMap">
  <div className="row between wrapline"><b>{history?'历史价格 · 未复核':'酒店位置'} · {titles.length} 家</b><button className="outline" onClick={()=>toggle(!shown)}>{shown?<><List size={16}/>返回列表</>:<><Map size={16}/>价格地图</>}</button></div>
  {shown&&<>
   <p className="liveNote">已定位 {mapped.length} / {titles.length} 家{pending?' · 正在核对 '+pending+' 家位置':''}。标注为各酒店最低展示价，未匹配的酒店可在列表查看。</p>
   <div className="stayCanvas" ref={root} aria-label="酒店价格地图" hidden={!mapped.length}/>
   {mapped.length>0&&<>
    <small><BasemapCredit/> · 位置来源　谷歌地图</small>
    <div className="row"><select aria-label="地图酒店" value={selected?.q.title||''} onChange={e=>{const v=mapped.find(v=>v.q.title===e.target.value);if(v)choose(v);else{pick('');fit()}}}><option value="">查看全部酒店</option>{mapped.map(v=><option key={v.q.title} value={v.q.title}>{v.q.title} · {v.price}/{v.unit}</option>)}</select><button className="link" onClick={()=>{pick('');fit()}}>看全城</button></div>
   </>}
   {selected&&<div className="stayDetail"><a target="_blank" rel="noreferrer" href={mapLink(coords(selected.pos).join(','))}><b><Chinese text={selected.q.title}/></b> · 导航 ↗</a>
    {selected.arr.map((q,i)=><div key={i} className="seller">
     <div><a href={cleanURL(q.url)} target="_blank" rel="noreferrer"><Chinese text={q.name}/> ↗</a><small>{q.via?'经谷歌酒店 · ':''}{new Date(q.at).toLocaleString('zh-CN')}</small></div>
     <div className="stayCost"><strong>{rates[q.currency]?fmt(q.price/rates[q.currency]):q.price+' '+q.currency} / {q.unit==='night'?'晚':'全程'}</strong>
     {q.unit==='night'&&rates[q.currency]&&<small>全程约 {fmt(total(q,t)/rates[q.currency])}</small>}</div>
     {!history&&<button className="chip" onClick={()=>select(q)}>选用</button>}
    </div>)}</div>}
   {!pending&&!mapped.length&&<p>暂未核对到同名酒店的位置，请在列表查看。</p>}
  </>}
 </div>
}
