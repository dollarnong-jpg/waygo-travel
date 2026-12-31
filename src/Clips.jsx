import React,{useState,useEffect} from 'react'
import Chinese from './Chinese'
import {highlights,ranked} from './media'
import {directHost} from './official'
export async function media(source,city,title,signal){
 const r=await fetch(directHost+'/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,city,title}),signal})
 if(!r.ok)throw Error()
 return r.json()
}
const count=n=>n==null?'无公开数据':n.toLocaleString('zh-CN')
export function Clips({t,patch,links}){
 const [order,sort]=useState('views'),[active,play]=useState(''),[status,set]=useState('正在核对原作品数据…'),[more,expand]=useState(false)
 useEffect(()=>{
  const c=new AbortController()
  media('videos',t.to,'',c.signal).then(result=>{
   if(c.signal.aborted)return
   set(result.status)
   if(result.rows.length)patch({clips:result.rows,clipAt:result.at})
  }).catch(()=>{if(!c.signal.aborted)set('本机视频查询未连接')})
  return()=>c.abort()
 },[t.id])
 const rows=ranked([...(t.clips||[]).map(q=>({...q,at:t.clipAt})),...Object.values(t.guides||{}).flat()],order)
 const hot=rows.filter(q=>q.views>0||q.likes>0)
 const other=rows.filter(q=>!(q.views>0||q.likes>0))
 function card(q){
  const id=q.url.match(/^https:\/\/www\.bilibili\.com\/video\/(BV\w{10})\//)?.[1]
  const summary=q.summary||highlights(q)
  return <article key={q.url}>
   <div className="clipSource"><Chinese text={q.name}/> {q.author&&' · '+q.author}</div>
   <a href={q.url} target="_blank" rel="noreferrer"><b><Chinese text={q.title}/></b></a>
   {(q.views!=null||q.likes!=null)&&<div className="clipStats" title={q.at?new Date(q.at).toLocaleString('zh-CN'):''}>{q.views!=null&&'播放 '+count(q.views)}　{q.likes!=null&&'点赞 '+count(q.likes)}</div>}
   {summary&&<p>看点 · <Chinese text={summary}/></p>}
   {active===id&&id&&<iframe title={q.title} loading="lazy" allowFullScreen src={'https://player.bilibili.com/player.html?bvid='+id+'&autoplay=0'}/>}
   <div className="row wrapline">{id&&<button className="chip" onClick={()=>play(active===id?'':id)}>{active===id?'收起':'播放原片'}</button>}
   <a className="link" href={q.url} target="_blank" rel="noreferrer">{q.video?'原视频':'原作品'} ↗</a></div>
  </article>
 }
 return <section className="box clips"><h3>热门影音攻略</h3>
  <div className="row"><button className="chip" aria-pressed={order==='views'} onClick={()=>sort('views')}>高播放</button><button className="chip" aria-pressed={order==='likes'} onClick={()=>sort('likes')}>高点赞</button></div>
  <small>{hot.length?'按已取得的作品数据排序，提炼自标题、简介和章节。':status}{t.clipAt?' · 哔哩哔哩 '+new Date(t.clipAt).toLocaleString('zh-CN'):''}</small>
  {hot.slice(0,more?undefined:3).map(card)}
  {hot.length>3&&<button className="expand" onClick={()=>expand(!more)}>{more?'收起':'全部 '+hot.length+' 条'}</button>}
  {other.length>0&&<details><summary>未读到热度的作品 · {other.length}</summary>{other.map(card)}</details>}
  <h4>更多攻略与地图</h4>
  {links.map(p=><a className="row between subtotal" key={p.name} href={p.url} target="_blank" rel="noreferrer"><Chinese text={p.name}/> ↗</a>)}
 </section>
}
