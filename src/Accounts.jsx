import React,{useEffect,useState} from 'react'
import {ShieldCheck,ArrowUpRight,X} from 'lucide-react'
import {platforms} from './platforms'
import './accounts.css'
export default function Accounts(){
 const [state,set]=useState({profiles:[]}),[busy,wait]=useState(false),[message,note]=useState(''),[queue,steps]=useState([])
 async function act(action,id){
  try{
   const r=await fetch('/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id})})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(data.error){note(data.error);return}
   set(data);return data
  }catch{note('无法连接本机查价服务。请先启动或更新本机版。')}
 }
 useEffect(()=>{act('list')},[])
 useEffect(()=>{
  if(busy)return
  const id=setInterval(()=>{if(!document.hidden)act('list')},5000)
  return()=>clearInterval(id)
 },[busy])
 const info=a=>state.profiles.find(r=>r.id===a.id)||{}
 const active=platforms.find(a=>a.id===state.open)
 const target=new URLSearchParams(location.search).get('platform')
 const flagged=platforms.filter(a=>info(a).enabled&&info(a).status?.includes('验证')).sort((a,b)=>Number(b.id===target)-Number(a.id===target))
 const pending=[...flagged,...platforms.filter(a=>!info(a).enabled)]
 const focus=platforms.find(a=>a.id===target)
 async function start(list){
  if(!list.length)return
  wait(true);note('');steps(list)
  await act('open',list[0].id);wait(false)
 }
 async function next(action){
  wait(true);note('')
  if(active&&!await act(action,active.id)){wait(false);return}
  const remaining=queue.slice(1)
  steps(remaining)
  if(remaining.length)await act('open',remaining[0].id)
  else note('本轮已结束。回到原行程，页面将重新查询待验证的平台。')
  wait(false)
 }
 return <main className="accounts">
  <div className="row between"><b>Waygo 远行</b><span>仅限本机</span></div>
  <h1>平台登录中心</h1>
  <p>在每个平台自己的窗口完成登录或验证，保留窗口，回到这里点击「启用」。同一平台的机票、酒店和攻略共用该登录状态。平台可能要求再次验证。</p>
  <section className="accountActions">
   <h3><ShieldCheck size={21}/> 已启用 {state.profiles.filter(r=>r.enabled).length} / {platforms.length} 家</h3>
   <p>专用浏览器资料保存在这台 Mac 的当前用户目录。请勿在此输入密码。启用表示允许查价时使用该资料，不代表平台已确认登录。跳过只会关闭窗口，清除可删除对应的专用资料。</p>
   {active||queue.length?<><b>{active?('请在平台窗口完成验证或登录 · '+(active.cn||active.name)):'当前窗口已关闭，可重新打开或跳过'} {queue.length>1&&' · 余 '+(queue.length-1)+' 家'}</b>
   <div className="row wrapline">
    {active?<button className="primary" disabled={busy} onClick={()=>next('save')}>启用{queue.length>1?'并继续':'并关闭'}</button>:<button className="primary" disabled={busy} onClick={()=>start(queue)}>重新打开</button>}
    <button className="chip" disabled={busy} onClick={()=>next('cancel')}>跳过</button>
    <button className="chip" disabled={busy} onClick={async()=>{if(active)await act('cancel',active.id);steps([])}}>结束本轮</button>
   </div></>:<div className="row wrapline">
    {focus&&!flagged.includes(focus)&&<button className="primary" disabled={busy||info(focus).busy} onClick={()=>start([focus])}>打开{focus.cn||focus.name}</button>}
    {flagged.length>0&&<button className="primary" disabled={busy||info(flagged[0]).busy} onClick={()=>start(flagged)}>去验证 · {flagged[0].cn||flagged[0].name}{flagged.length>1?' 等 '+flagged.length+' 家':''}</button>}
    <button className="chip" disabled={busy||!state.profiles.length||!pending.length} onClick={()=>start(pending)}>依次登录待处理平台</button><button className="chip" disabled={busy||!state.profiles.length} onClick={()=>start(platforms.slice(0,4))}>携程、去哪儿、美团、携程国际版</button></div>}
   <small role="status">{busy?'正在处理，请稍候…':message}</small>
  </section>
  {platforms.map(a=>{const s=info(a);return <section className="accountRow" key={a.id}>
   <div><b>{a.cn||a.name}</b>{a.cn&&<small>{a.name}</small>}<small>{a.types.join(' · ')}</small></div>
   <span>{active===a?'窗口已打开':s.busy?'查价中':s.pending?['','机票','酒店','门票','攻略','套餐'][s.pending]+' · 待验证':s.enabled?s.status||'已启用 · 待查价':'未启用'}</span>
   <button className="chip" disabled={!!active||busy||s.busy||!!queue.length} onClick={()=>{window.scrollTo(0,0);start([a])}}>{s.pending?'去验证':s.enabled?'重新登录':'登录'} <ArrowUpRight size={13}/></button>
   <button className="clearProfile" aria-label={'清除'+a.name} disabled={busy||s.busy||!!active} onClick={async()=>{if(confirm('清除 '+a.name+' 的 Waygo 专用浏览器资料并停止复用？')){wait(true);await act('forget',a.id);wait(false)}}}><X size={16}/>清除</button>
  </section>})}
 </main>
}
