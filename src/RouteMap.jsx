import React,{useEffect,useRef,useState} from 'react'
import {hasPos} from './core'
import {rendered,translated} from './language'
import 'maplibre-gl/dist/maplibre-gl.css'
const markerName=(p,i)=>{const value=rendered(p.name);return /[一-龥]/.test(value)?value:'第 '+(i+1)+' 站'}
const markerText=(p,i)=>{
 const node=document.createElement('span')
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
 const [module,r]=await Promise.all([import('maplibre-gl'),fetch('https://tiles.openfreemap.org/styles/liberty',{signal:AbortSignal.timeout(6500)})])
 if(!r.ok)throw Error()
 const style=await r.json()
 const gl=module.default
 for(const layer of style.layers){
  if(!layer.layout?.['text-field']||layer.id.includes('shield'))continue
  // Native vector labels when available. Never display a guessed translation of a street.
  layer.layout['text-field']=['coalesce',['get','name:zh-Hans'],['get','name:zh'],['get','name_zh'],['get','name:zh-Hant'],'']
 }
 if(dispose.closed)return
 const map=new gl.Map({container:el,style,attributionControl:false,localIdeographFontFamily:'PingFang SC,Microsoft YaHei,sans-serif',locale:{'NavigationControl.ZoomIn':'放大','NavigationControl.ZoomOut':'缩小','Map.Title':'行程地图'},dragRotate:false,pitchWithRotate:false})
 dispose.now=()=>map.remove()
 map.scrollZoom.disable()
 map.addControl(new gl.NavigationControl({showCompass:false}),'top-left')
 const coords=points.flatMap((p,i)=>{
  if(!hasPos(p))return []
  const pos=[p.lng,p.lat],marker=markerText(p,i)
  new gl.Marker({element:marker,anchor:'center'}).setLngLat(pos).addTo(map)
  return [pos]
 })
 const bounds=new gl.LngLatBounds(coords[0],coords[0])
 coords.forEach(pos=>bounds.extend(pos))
 map.fitBounds(bounds,{padding:42,maxZoom:15,duration:0})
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
 L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png',{maxZoom:18}).addTo(map)
 const coords=[]
 points.forEach((p,i)=>{
  if(!hasPos(p))return
  const pos=[p.lat,p.lng];coords.push(pos)
  L.marker(pos,{title:p.name,icon:L.divIcon({className:'routeSimple',html:markerText(p,i),iconSize:[28,28]})}).addTo(map)
 })
 L.polyline(coords,{color:'#0578ee',weight:3,dashArray:'6 7'}).addTo(map)
 map.fitBounds(coords,{padding:[40,40],maxZoom:15})
}
export default function RouteMap({points}){
 const ref=useRef(),[fallback,setFallback]=useState(false)
 const key=JSON.stringify(points.map(p=>[p.name,p.lat,p.lng]))
 useEffect(()=>{
  if(!points.some(hasPos))return
  const el=ref.current,dispose={closed:false}
  setFallback(false)
  vector(el,points,dispose).catch(()=>{
   if(dispose.closed)return
   dispose.now?.();el.replaceChildren();setFallback(true)
   simple(el,points,dispose).catch(()=>{})
  })
  return()=>{dispose.closed=true;dispose.now?.()}
 },[key])
 if(!points.some(hasPos))return null
 return <><div className="map" ref={ref}/><div className="credit">地图数据 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">开放街图 OpenStreetMap</a> · {fallback?<a href="https://carto.com/attributions" target="_blank" rel="noreferrer">制图 CARTO</a>:<><a href="https://openfreemap.org" target="_blank" rel="noreferrer">开放地图 OpenFreeMap</a> · <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">开放瓦片 OpenMapTiles</a></>}</div></>
}
