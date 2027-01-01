import {menuPrice,pinGroups} from './mealPrices'
import MenuPrice from './MenuPrice'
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
 const priced=points.filter(menuPrice)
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
    const groups=pinGroups(points,r=>map.project(coords(r)),chosen.current)
    for(const {list,cluster,active,text} of groups){
     const r=list[0],many=list.length>1
     const html=document.createElement('span')
     html.textContent=text
     if(!cluster&&many){
      const count=document.createElement('sup')
      count.textContent='+'+(list.length-1)
      html.append(count)
     }
     const title=cluster?text+'，点击放大':r.name+' · '+award(r.tier)+' · '+text
     const marker=L.marker(coords(r),{title,alt:title,zIndexOffset:active?3000:cluster?0:200,icon:L.divIcon({className:'mealPin '+(cluster?'cluster':tone(r))+(active?' current':''),iconSize:[88,30],iconAnchor:[44,32],html})}).addTo(pins)
     marker.on('click',()=>{
      if(cluster&&map.getZoom()<18){
       const zoom=map.getZoom()
       map.fitBounds(bound(list),{padding:[56,46],maxZoom:18,animate:false})
       if(map.getZoom()<=zoom)map.setView(coords(r),Math.min(18,zoom+2),{animate:false})
       return
      }
      group(many?list:[])
      callback.current(r.url)
     })
    }
   }
   const fit=()=>map.fitBounds(bound(points),{padding:[58,46],maxZoom:15,animate:false})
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
  {!!priced.length&&<div className="mealMenuList">{priced.map(r=>
   <button key={r.url} aria-pressed={focus===r.url} onClick={()=>{group([]);pick(r.url);api.current?.show(r)}}>
    <b>{menuPrice(r).label} / 人</b><Chinese text={r.name} hint="餐厅名称"/>
   </button>)}</div>}
  <div className="mealLegend"><span>★ 星级</span><span>必 · 必比登</span><span>选 · 入选</span><span>点击家数放大，点价签查看餐厅</span></div>
  <small>金额为每人菜单参考价，未查到菜单时显示指南相对价位。用餐费用需另计。<br/>{failed&&'部分底图未载入，可点击餐厅导航。'}<BasemapCredit/></small>
  {selected&&<div className="mealCard">
   {stack.some(r=>r.url===focus)&&<select value={focus} aria-label="附近的餐厅" onChange={e=>pick(e.target.value)}>{stack.map(r=><option value={r.url} key={r.url}>{r.name}</option>)}</select>}
   <div className="row between wrapline"><a href={selected.url} target="_blank" rel="noreferrer"><b><Chinese text={selected.name} hint="餐厅名称"/></b> ↗</a><strong>{award(selected.tier)}{selected.green?' · 绿星':''}</strong></div>
   <p><Chinese text={cuisineName(selected.cuisine)}/>　<MenuPrice r={selected}/></p>
   <small><Chinese text={selected.address||selected.location} hint="餐厅地址"/></small>
   <div className="row between"><a className="link" href={mapLink(selected.lat+','+selected.lng)} target="_blank" rel="noreferrer"><Navigation size={15}/>地图导航</a>
    <button className="chip" onClick={()=>add(selected,scheduled)}>{scheduled>=0?'已加入 D'+(scheduled+1)+' · 移除':'+ 加入 D'+(day+1)}</button></div>
   </div>}
 </section>
}
