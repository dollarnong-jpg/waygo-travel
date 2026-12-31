import React from 'react'
let cached
export async function vectorStyle(){
 if(!cached)cached=fetch('https://tiles.openfreemap.org/styles/liberty',{signal:AbortSignal.timeout(8000)}).then(async r=>{
  if(!r.ok)throw Error()
  const style=await r.json()
  for(const layer of style.layers){
   if(!layer.layout?.['text-field']||layer.id.includes('shield'))continue
   layer.layout['text-field']=['coalesce',['get','name:zh-Hans'],['get','name:zh'],['get','name_zh'],['get','name:zh-Hant'],'']
  }
  return style
 }).catch(e=>{cached=null;throw e})
 return structuredClone(await cached)
}
export const font='PingFang SC,Microsoft YaHei,sans-serif'
export function BasemapCredit(){
 return <>地图 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">开放街图 OpenStreetMap</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">开放地图 OpenFreeMap</a> · <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">开放瓦片 OpenMapTiles</a></>
}
export function raster(L,map){
 return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18}).addTo(map)
}
// Keep the vector background outside Leaflet's translated marker pane.
// A 512px GL world at zoom 0 corresponds to Leaflet zoom 1.
export function basemap(L,map,fail){
 let gone=false,gl,timer
 const el=document.createElement('div')
 el.className='localBase'
 el.setAttribute('aria-hidden','true')
 map.getContainer().prepend(el)
 const update=()=>{
  if(gone||!gl)return
  const center=map.getCenter()
  gl.resize()
  gl.jumpTo({center:[center.lng,center.lat],zoom:map.getZoom()-1})
 }
 function clear(){
  gone=true
  clearTimeout(timer)
  map.off('move resize',update)
  gl?.remove()
  el.remove()
 }
 map.once('unload',clear)
 function fallback(){
  if(gone)return
  map.off('unload',clear)
  clear()
  const tiles=raster(L,map)
  if(fail)tiles.on('tileerror',()=>fail(true)).on('tileload',()=>fail(false))
 }
 map.whenReady(async()=>{
  try{
   const [{default:lib},style]=await Promise.all([import('maplibre-gl'),vectorStyle()])
   if(gone)return
   const c=map.getCenter()
   gl=new lib.Map({container:el,style,attributionControl:false,interactive:false,localIdeographFontFamily:font,center:[c.lng,c.lat],zoom:map.getZoom()-1})
   map.on('move resize',update)
   timer=setTimeout(fallback,16000)
   gl.once('load',()=>clearTimeout(timer))
   update()
  }catch{fallback()}
 })
}
