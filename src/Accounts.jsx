import Brand from './Brand'
import React,{useEffect,useState} from 'react'
import {ShieldCheck,ArrowUpRight,X,LockKeyhole,Monitor,ChevronDown,Plane,Hotel,Ticket,BookOpen} from 'lucide-react'
import {platforms} from './platforms'
import './accounts.css'
export default function Accounts(){
 const [filter,selectFilter]=useState('全部')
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
 const flagged=platforms.filter(a=>info(a).pending||info(a).enabled&&info(a).status?.includes('验证')).sort((a,b)=>Number(b.id===target)-Number(a.id===target))
 const pending=[...flagged,...platforms.filter(a=>!info(a).enabled&&!flagged.includes(a))]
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
 const enabled=state.profiles.filter(r=>r.enabled).length
 const filtered=platforms.filter(a=>filter==='全部'||(filter==='待验证'?flagged.includes(a):filter==='已启用'?info(a).enabled:!info(a).enabled))
 const symbols={机票:Plane,酒店:Hotel,门票:Ticket,攻略:BookOpen}
 return <div className="accountsPage">
  <header><div className="wrap bar"><Brand href="./#home"/><span className="localStatus"><Monitor size={17}/>仅限本机</span></div></header>
  <main className="accounts wrap">
  <div className="accountHeading"><h1>平台登录中心</h1>
   <p>已启用的平台会自动复用本机资料。仅在平台要求时重新登录或验证。</p></div>
  <section className="accountActions">
   <div className="accountProgress"><ShieldCheck size={22}/><h3>已启用 <b>{enabled}</b> / {platforms.length} 家</h3>
   <progress aria-label="已启用平台比例" value={enabled} max={platforms.length}/>{flagged.length>0&&<span>{flagged.length} 家待验证</span>}</div>
   {active||queue.length?<><b>{active?('请在平台窗口完成验证或登录 · '+(active.cn||active.name)):'当前窗口已关闭，可重新打开或跳过'} {queue.length>1&&' · 余 '+(queue.length-1)+' 家'}</b>
   <div className="row wrapline">
    {active?<button className="primary" disabled={busy} onClick={()=>next('save')}>启用{queue.length>1?'并继续':'并关闭'}</button>:<button className="primary" disabled={busy} onClick={()=>start(queue)}>重新打开</button>}
    <button className="chip" disabled={busy} onClick={()=>next('cancel')}>跳过</button>
    <button className="chip" disabled={busy} onClick={async()=>{if(active)await act('cancel',active.id);steps([])}}>结束本轮</button>
   </div></>:<div className="row wrapline">
    {focus&&!flagged.includes(focus)&&<button className="primary" disabled={busy||info(focus).busy} onClick={()=>start([focus])}>打开{focus.cn||focus.name}</button>}
    {flagged.length>0&&<button className="primary" disabled={busy||info(flagged[0]).busy} onClick={()=>start(flagged)}>去验证 · {flagged[0].cn||flagged[0].name}{flagged.length>1?' 等 '+flagged.length+' 家':''}</button>}
    <button className="chip" disabled={busy||!state.profiles.length||!pending.length} onClick={()=>start(pending)}>依次登录待处理平台</button><button className="chip" disabled={busy||!state.profiles.length} onClick={()=>start(platforms.slice(0,4).filter(a=>pending.includes(a)))}>携程、去哪儿、美团、携程国际版</button></div>}
   <details><summary><LockKeyhole size={14}/>登录资料与隐私 <ChevronDown size={14}/></summary>
    <p>专用浏览器资料仅保存在这台 Mac 的当前用户目录。请只在官方窗口输入密码。启用后，查价时会使用该平台资料，平台可能要求再次验证。跳过只关闭窗口，清除会删除该平台的专用资料。</p>
   </details>
   <small role="status">{busy?'正在处理，请稍候…':message}</small>
  </section>
  <div className="accountFilters" aria-label="筛选平台">{['全部','已启用','待验证','未启用'].map(f=><button key={f} aria-pressed={f===filter} onClick={()=>selectFilter(f)}>{f}</button>)}</div>
  <div className="accountTable">
  {!filtered.length&&<p className="noPlatforms">当前没有符合条件的平台</p>}
  {filtered.map(a=>{const s=info(a),Icon=symbols[a.types[0]]||BookOpen
   return <section className="accountRow" key={a.id}>
   <div className="platformSymbol" data-type={a.types[0]}><Icon size={19}/></div>
   <div><b>{a.cn||a.name}</b>{a.cn&&<small>{a.name}</small>}</div><small className="platformTypes">{a.types.join(' · ')}</small>
   <span className={'accountState '+(s.pending||flagged.includes(a)?'warn':s.enabled||s.busy||active===a?'ready':'')}>{active===a?'窗口已打开':s.busy?'查价中':s.pending?['','机票','酒店','门票','攻略','套餐'][s.pending]+' · 待验证':s.enabled?s.status||'已启用 · 自动复用':'未启用'}</span>
   <button className="chip" disabled={!!active||busy||s.busy||!!queue.length} onClick={()=>{window.scrollTo(0,0);start([a])}}>{s.pending?'去验证':s.enabled?'打开原站':'登录'} <ArrowUpRight size={13}/></button>
   <button className="clearProfile" aria-label={'清除'+a.name} disabled={busy||s.busy||!!active} onClick={async()=>{if(confirm('清除 '+a.name+' 的 Waygo 专用浏览器资料并停止复用？')){wait(true);await act('forget',a.id);wait(false)}}}><X size={16}/>清除</button>
  </section>})}
  </div>
 </main></div>
}
