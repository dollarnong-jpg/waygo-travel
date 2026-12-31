import {vectorStyle,font,raster,BasemapCredit} from './Basemap'
import Chinese from './Chinese'
import {mapLink,dist} from './core'
import {media} from './Clips'
import React,{useEffect,useRef,useState} from 'react'
import {hasPos} from './core'
import {rendered,translated} from './language'
import 'maplibre-gl/dist/maplibre-gl.css'
const markerName=(p,i)=>{const value=rendered(p.name);return /[一-龥]/.test(value)?value:'第 '+(i+1)+' 站'}
const markerText=(p,i,pick)=>{
 const node=document.createElement('button')
 node.type='button'
 node.setAttribute('aria-label','第 '+(i+1)+' 站 '+p.name+'，查看简介与图片')
 node.addEventListener('click',event=>{event.stopPropagation();pick(i)})
 node.className='routePin'
 const number=document.createElement('b')
 number.textContent=i+1
 const label=document.createElement('span')
 label.textContent=markerName(p,i)
 node.append(number,label)
 node.title=p.name
 if((p.source||p.meal)&&!/[一-龥]/.test(rendered(p.name)))translated(p.name).then(v=>{if(v)label.textContent=v})
 return node
}
async function vector(el,points,dispose){
 const [{default:gl},style]=await Promise.all([import('maplibre-gl'),vectorStyle()])
 if(dispose.closed)return
 const map=new gl.Map({container:el,style,attributionControl:false,localIdeographFontFamily:font,locale:{'NavigationControl.ZoomIn':'放大','NavigationControl.ZoomOut':'缩小','Map.Title':'行程地图'},dragRotate:false,pitchWithRotate:false})
 dispose.now=()=>map.remove()
 map.scrollZoom.disable()
 map.addControl(new gl.NavigationControl({showCompass:false}),'top-left')
 const coords=points.flatMap((p,i)=>{
  if(!hasPos(p))return []
  const pos=[p.lng,p.lat],marker=markerText(p,i,dispose.pick)
  new gl.Marker({element:marker,anchor:'center'}).setLngLat(pos).addTo(map)
  return [pos]
 })
 const bounds=new gl.LngLatBounds(coords[0],coords[0])
 coords.forEach(pos=>bounds.extend(pos))
 map.fitBounds(bounds,{padding:54,maxZoom:15,duration:0})
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(reject,11000)
  map.once('load',()=>{clearTimeout(timer);resolve()})
 })
 if(dispose.closed||coords.length<2)return
 map.addSource('waygo-path',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords}}})
 map.addLayer({id:'waygo-path',type:'line',source:'waygo-path',paint:{'line-color':'#0676ed','line-width':3,'line-dasharray':[2,2]}})
}
async function simple(el,points,dispose){
 const {default:L}=await import('leaflet')
 if(dispose.closed)return
 const map=L.map(el,{scrollWheelZoom:false,attributionControl:false,zoomControl:false})
 dispose.now=()=>map.remove()
 L.control.zoom({zoomInTitle:'放大',zoomOutTitle:'缩小'}).addTo(map)
 raster(L,map)
 const coords=[]
 points.forEach((p,i)=>{
  if(!hasPos(p))return
  const pos=[p.lat,p.lng];coords.push(pos)
  L.marker(pos,{title:p.name,icon:L.divIcon({className:'routeSimple',html:markerText(p,i,dispose.pick),iconSize:[28,28]})}).addTo(map)
 })
 L.polyline(coords,{color:'#0578ee',weight:3,dashArray:'6 7'}).addTo(map)
 map.fitBounds(coords,{padding:[40,40],maxZoom:15})
}
export default function RouteMap({points,city}){
 const [focus,pick]=useState(null)
 const ref=useRef(),[fallback,setFallback]=useState(false)
 const key=JSON.stringify(points.map(p=>[p.name,p.lat,p.lng]))
 useEffect(()=>{
  pick(null)
  if(!points.some(hasPos))return
  const el=ref.current,dispose={closed:false,pick}
  setFallback(false)
  vector(el,points,dispose).catch(()=>{
   if(dispose.closed)return
   dispose.now?.();el.replaceChildren();setFallback(true)
   simple(el,points,dispose).catch(()=>{})
  })
  return()=>{dispose.closed=true;dispose.now?.()}
 },[key])
 if(!points.some(hasPos))return null
 return <><div className="map" ref={ref}/>{points[focus]&&<Place key={city+points[focus].name} p={points[focus]} city={city} close={()=>pick(null)}/>}<div className="credit">{fallback?<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">地图 © 开放街图 OpenStreetMap</a>:<BasemapCredit/>}</div></>
}

async function wiki(p,city,signal){
 const params=new URLSearchParams({action:'query',origin:'*',format:'json',prop:'coordinates|pageimages|info',inprop:'url',pithumbsize:480,redirects:1,converttitles:1,titles:p.name+' ('+city+')|'+p.name})
 const r=await fetch('https://zh.wikipedia.org/w/api.php?'+params,{signal})
 const pages=(await r.json()).query?.pages||{}
 for(const article of Object.values(pages)){
  const c=article.coordinates?.[0]
  if(c&&article.thumbnail?.source&&dist(p,{lat:c.lat,lng:c.lon})<2)return {photo:article.thumbnail.source,url:article.fullurl,source:'维基百科'}
 }
}
function Place({p,city,close}){
 const [image,set]=useState(),[backup,save]=useState()
 useEffect(()=>{
  const c=new AbortController()
  const signal=AbortSignal.any([c.signal,AbortSignal.timeout(18000)])
  const requests=[media('sight',city,p.name,signal).then(r=>{
   const hit=r.rows.find(v=>v.photo&&dist(v,p)<2)
   if(hit)return {...hit,source:'谷歌地图'}
  }),wiki(p,city,signal)]
  let first=false
  Promise.all(requests.map(r=>r.then(v=>{
   if(!v||c.signal.aborted)return
   if(first)save(v)
   else {first=true;set(v)}
  }).catch(()=>{}))).then(()=>{if(!c.signal.aborted&&!first)set(null)})
  return()=>c.abort()
 },[p.name,city])
 return <article className="pointCard" aria-live="polite">
  <div className="row between"><b><Chinese text={p.name}/></b><button className="link" aria-label="关闭景点简介" onClick={close}>关闭</button></div>
  <small>{p.range} · 约 {p.minutes} 分钟</small>
  {image||backup?<a target="_blank" rel="noreferrer" href={(image||backup).url}><img referrerPolicy="no-referrer" src={(image||backup).photo} alt={p.name} onError={()=>{if(image)set(null);else save(null)}}/><small>照片来源 · {(image||backup).source} ↗</small></a>:<small>{image===undefined?'正在查找景点照片…':'暂未取得可核对的照片'}</small>}
  <p><Chinese text={p.activity} local={!p.source}/></p>
  <a className="link" target="_blank" rel="noreferrer" href={mapLink(city+' '+p.name)}>地图详情与更多照片 ↗</a>
 </article>
}
