import {basemap,BasemapCredit} from './Basemap'
import React,{useEffect,useRef,useState} from 'react'
import {award,cuisineName} from './meals'
import {hasPos,mapLink} from './core'
import Chinese from './Chinese'
import {LocateFixed,Navigation} from 'lucide-react'

const tone=r=>r.tier>0?'star':r.tier===0?'bib':'guide'
export default function DiningMap({rows,focus,pick,planned,add,day}){
 const el=useRef(),api=useRef(),[failed,fail]=useState(false),[stack,group]=useState([])
 const points=rows.filter(hasPos),key=points.map(p=>p.url).join('|')
 const selected=points.find(p=>p.url===focus)
 const chosen=useRef(focus)
 chosen.current=focus
 const callback=useRef(pick);callback.current=pick
 useEffect(()=>{
  if(!points.length)return
  let gone=false,map,observer
  group([])
  import('leaflet').then(({default:L})=>{
   if(gone)return
   map=L.map(el.current,{attributionControl:false,zoomAnimation:false,scrollWheelZoom:false,zoomControl:false,maxZoom:18})
   L.control.zoom({zoomInTitle:'放大',zoomOutTitle:'缩小'}).addTo(map)
   basemap(L,map,v=>{if(!gone)fail(v)})
   const coords=p=>[p.lat,p.lng],bound=list=>L.latLngBounds(list.map(coords))
   const pins=L.layerGroup().addTo(map)
   function draw(){
    pins.clearLayers()
    const groups=new Map()
    for(const p of points){
     const {x,y}=map.project(coords(p)),step=map.getZoom()===18?18:41
     const cell=Math.floor(x/step)+':'+Math.floor(y/step)
     if(!groups.has(cell))groups.set(cell,[])
     groups.get(cell).push(p)
    }
    for(const list of groups.values()){
     const r=list[0],many=list.length>1,active=list.some(p=>p.url===chosen.current)
     const html=document.createElement('span')
     html.textContent=many?list.length:r.tier>0?'★':r.tier===0?'必':'选'
     const title=many?list.length+' 家餐厅，点击查看':r.name+' · '+award(r.tier)
     const marker=L.marker(bound(list).getCenter(),{title,alt:title,zIndexOffset:active?3000:many?200:0,icon:L.divIcon({className:'mealPin '+(many?'cluster':tone(r))+(active?' current':''),iconSize:many?[34,34]:[25,25],html})}).addTo(pins)
     marker.on('click',()=>{
      if(many&&map.getZoom()<18){
       map.fitBounds(bound(list),{padding:[42,42],maxZoom:18})
       return
      }
      group(many?list:[])
      callback.current(r.url)
     })
    }
   }
   const fit=()=>map.fitBounds(bound(points),{padding:[34,34],maxZoom:15,animate:false})
   map.on('moveend',draw)
   fit()
   const show=r=>{map.setView(coords(r),Math.max(16,map.getZoom()),{animate:false});draw()}
   api.current={fit,show,draw}
   if(selected)show(selected)
   observer=new ResizeObserver(()=>{if(!gone)map.invalidateSize()})
   observer.observe(el.current)
  }).catch(()=>{if(!gone)fail(true)})
  return()=>{gone=true;observer?.disconnect();map?.remove();api.current=null}
 },[key])
 useEffect(()=>{if(selected)api.current?.show(selected);else api.current?.draw()},[focus])
 if(!points.length)return null
 const scheduled=selected?planned(selected):-1
 return <section className="mealMap">
  <div className="row between"><b>餐厅分布 · {points.length} 家</b><button className="link" onClick={()=>{pick('');group([]);api.current?.fit()}}><LocateFixed size={15}/>查看全城</button></div>
  <div ref={el} className="mealCanvas" aria-label="米其林餐厅分布地图"/>
  <div className="mealLegend"><span>★ 星级</span><span>必 · 必比登</span><span>选 · 入选</span><span>点击数字展开附近餐厅</span></div>
  <small>{failed&&'部分底图未载入，可点击餐厅导航。'}<BasemapCredit/></small>
  {selected&&<div className="mealCard">
   {stack.some(r=>r.url===focus)&&<select value={focus} aria-label="附近的餐厅" onChange={e=>pick(e.target.value)}>{stack.map(r=><option value={r.url} key={r.url}>{r.name}</option>)}</select>}
   <div className="row between wrapline"><a href={selected.url} target="_blank" rel="noreferrer"><b><Chinese text={selected.name} hint="餐厅名称"/></b> ↗</a><strong>{award(selected.tier)}{selected.green?' · 绿星':''}</strong></div>
   <p><Chinese text={cuisineName(selected.cuisine)}/>　{'$'.repeat(selected.level)}</p>
   <small><Chinese text={selected.address||selected.location} hint="餐厅地址"/></small>
   <div className="row between"><a className="link" href={mapLink(selected.lat+','+selected.lng)} target="_blank" rel="noreferrer"><Navigation size={15}/>地图导航</a>
    <button className="chip" onClick={()=>add(selected,scheduled)}>{scheduled>=0?'已加入 D'+(scheduled+1)+' · 移除':'+ 加入 D'+(day+1)}</button></div>
   </div>}
 </section>
}
