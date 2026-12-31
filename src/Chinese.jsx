import React,{useEffect,useState,useRef} from 'react'
import {needsChinese,rendered,translated} from './language'
export default function Chinese({text,local=false,cn='',hint=''}){
 const s=String(text||'')
 const [pair,show]=useState([]),ref=useRef()
 const fast=local?s:cn||rendered(s),required=!local&&!cn&&needsChinese(fast)&&!/^([A-Z]{2,3}[ 0-9–→⇄\-:]+)+[A-Z]{2,3}$/.test(s)
 useEffect(()=>{
  if(!required)return
  let live=true
  const run=()=>translated(s,()=>live).then(value=>{if(live)show([s,value])})
  let observer
  if(ref.current&&!ref.current.closest('.report')&&globalThis.IntersectionObserver){
   observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){observer.disconnect();run()}
   },{rootMargin:'180px'})
   observer.observe(ref.current)
  }else run()
  return()=>{live=false;observer?.disconnect()}
 },[s,required])
 const value=pair[0]===s&&pair[1]||fast
 if(!s||value===s&&(!required||!needsChinese(s)))return s
 const fallback=hint||'原文'
 return <span ref={ref} className="bi" lang="zh-CN">{value!==s?value:pair[0]===s?fallback+' · 暂无译文':fallback+' · 翻译中'}<span className="original" lang="">{s}</span></span>
}
