import Brand from './Brand'
import Deals from './Deals'
import Accounts from './Accounts'
import {localService,accountsURL} from './platforms'
import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {startOfToday,startOfMonth} from 'date-fns'
import {DayPicker} from 'react-day-picker'
import {zhCN} from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import {Search,Plane,BedDouble,Ticket,Compass,BookOpen,Globe,Heart,CalendarDays,MapPin,ArrowLeftRight,Users,ChevronDown,ChevronLeft,ChevronRight,ArrowUpRight,Plus,Minus,X,Check,Map,Trash2,BriefcaseBusiness,PlaneTakeoff,Navigation,ArrowLeft,Menu,ArrowRight} from 'lucide-react'
import {cards,cities,city} from './places'
import {withMeals} from './meals'
import Location from './Location'
import {iso,shift,asDate,days,categories,dateLabel,plan,nearby} from './core'
import {upgrade} from './itinerary'
import Guests from './Guests'
import {sameSearch,validAges,party} from './search'
import Workspace from './workspace'
import './style.css'
import './edition.css'
const tabs=[Compass,Plane,BedDouble,Ticket,BookOpen]
const initialDay=iso(new Date())
const initial={from:'上海',to:'东京',start:shift(initialDay,30),end:shift(initialDay,34),people:2,rooms:1,childAges:[]}
function useLocal(key,init){
 const [v,set]=useState(()=>{try{return JSON.parse(localStorage.getItem('waygo.'+key))??init}catch{return init}})
 useEffect(()=>{try{localStorage.setItem('waygo.'+key,JSON.stringify(v))}catch{alert('浏览器存储空间不足，请先导出攻略。')}},[v])
 return [v,set]
}
function Picker({v,change,close}){
 const [today]=useState(startOfToday)
 const firstMonth=startOfMonth(today)
 let [range,set]=useState({from:asDate(v.start),to:asDate(v.end)})
 return <div className="picker"><DayPicker locale={zhCN} mode="range" selected={range} onSelect={(r,d)=>{if(range?.to||!range?.from||d<=range.from)set({from:d});else set({from:range.from,to:d})}} defaultMonth={firstMonth} startMonth={firstMonth} today={today} disabled={{before:today}} numberOfMonths={window.innerWidth>=790?2:1} showOutsideDays={false}/><div className="row between"><span>{range?.to?days({start:iso(range.from),end:iso(range.to)})+' 天行程':'选择返程日期'}</span><button className="primary small" disabled={!range?.to || (range.to-range.from)>90.1*86400000} onClick={()=>{change({start:iso(range.from),end:iso(range.to)});close()}}>{range?.to&&(range.to-range.from)>90.1*86400000?'最多 90 晚':'确定'}</button></div></div>
}
function SearchBox({value:v,setValue,run,compact=false,tab,setTab}){
 const [open,pop]=useState(''),[error,warn]=useState(''),ref=useRef()
 const change=p=>{setValue({...v,...p});warn('')}
 const close=()=>pop('')
 useEffect(()=>{function outside(e){if(!ref.current?.contains(e.target)||e.key==='Escape')close()}document.addEventListener('pointerdown',outside);document.addEventListener('keydown',outside);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',outside)}},[])
 function location(k,label,Icon){
  return <Location field={k} {...{label,Icon,v,change,open,pop,close}}/>
 }
 function submit(){if(!validAges(v)){pop('guests');return}let from=v.from.trim(),to=v.to.trim();if(!from||!to||from===to&&tab===1)return warn('请填写有效的出发地和目的地');if(v.start<iso(new Date())||days(v)<2)return warn('请重新选择出行日期');close();run({...v,from,to},tab)}
 return <div className={'searchBox '+(compact?'compact':'')} ref={ref}>
 {!compact&&<div className="tabs">{tabs.map((Icon,i)=><button className={tab===i?'active':''} key={i} onClick={()=>{setTab(i);close()}}><Icon size={20}/>{i===0?'自由行':categories[i]}</button>)}</div>}
 <div className="fields">
 {location('from','出发地',PlaneTakeoff)}
 <button className="swap" aria-label="交换出发地和目的地" onClick={()=>{change({from:v.to,to:v.from,fromCode:v.toCode,toCode:v.fromCode});close()}}><ArrowLeftRight size={16}/></button>
 {location('to','目的地',MapPin)}
 <div className="field date"><button onClick={()=>pop(open==='date'?'':'date')}><CalendarDays/><span>出行日期<b>{dateLabel(v.start)} <em>–</em> {dateLabel(v.end)}</b></span></button>
 {open==='date'&&<div className="popover calendar"><Picker v={v} change={change} close={close}/></div>}</div>
 <Guests {...{v,change,close}} open={open==='guests'} toggle={()=>pop(open==='guests'?'':'guests')}/>
 <button className="primary go" onClick={submit}><Search size={21} strokeWidth={2.3}/>{['搜索比价','查机票','查酒店','查门票','查攻略'][tab]}</button>
 </div>{error&&<div className="error">{error}</div>}</div>
}
const covers=[
 ['alps','瑞士 · 布里恩茨湖','因特拉肯'],
 ['bali','印度尼西亚 · 巴厘岛','巴厘岛'],
 ['paris','法国 · 巴黎','巴黎'],
 ['santorini','希腊 · 圣托里尼','圣托里尼']
]
function Explore({v,setV,run,tab,setTab}){
 const [index,choose]=useState(0)
 const [picture,caption,to]=covers[index]
 return <section className="hero">
  <div className="scenery" key={picture}><img fetchPriority="high" src={'./img/'+picture+'.webp'} alt={caption}/></div>
  <div className="wrap heroText">
   <h1>下一站，去哪里？</h1>
   <p>比价机票、酒店和门票，规划你的专属旅程</p>
   <div className="heroPlaces">
    <button className="pin" onClick={()=>run({...v,to,toCode:undefined,...(v.from===to?{from:'上海',fromCode:undefined}:{})},4)}><MapPin size={15}/>{caption}<ArrowUpRight size={14}/></button>
    <div className="coverSwitch">{covers.map(([,label],i)=>
     <button key={label} aria-label={'切换风景至'+label} aria-pressed={i===index} onClick={()=>choose(i)}/>)}</div>
   </div>
  </div>
  <SearchBox {...{value:v,setValue:setV,run,tab,setTab}}/>
 </section>
}
function App(){
 const [trips,save]=useLocal('trips',[]),[favs,fav]=useLocal('favorites',[]),[money,setMoney]=useLocal('currency','CNY')
 const [defaults,setDefaults]=useLocal('searchDefaults',{})
 const [page,route]=useState(location.hash.slice(1)||'home'),[popup,show]=useState(''),[v,setV]=useState(()=>({...initial,...defaults,to:defaults.from===initial.to?'':initial.to})),[start,setStart]=useState(0),[tab,setTab]=useState(0),[workspaceTab,mode]=useState(0),[msg,toast]=useState(''),[rates,setRates]=useState({CNY:1}),[rateDate,setDate]=useState('')
 const current=trips.find(t=>t.id===page),active=current?upgrade(current):null,top=useRef(),timer=useRef(),tripRef=useRef(trips);tripRef.current=trips
 const notify=s=>{toast(s);clearTimeout(timer.current);timer.current=setTimeout(()=>toast(''),3200)}
 useEffect(()=>{function sync(){route(location.hash.slice(1)||'home');show('');window.scrollTo(0,0)}
 function outside(e){if(!top.current?.contains(e.target)||e.key==='Escape')show('')}
 window.addEventListener('hashchange',sync);document.addEventListener('pointerdown',outside);document.addEventListener('keydown',outside)
 return()=>{window.removeEventListener('hashchange',sync);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',outside)}},[])
 useEffect(()=>{if(!active&&popup!=='currency'&&money==='CNY')return;fetch('https://api.frankfurter.dev/v1/latest?base=CNY').then(r=>r.json()).then(data=>{if(data.rates){setRates({CNY:1,...data.rates});setDate(data.date)}}).catch(()=>{})},[!!active,popup==='currency'])
 const navigate=target=>{show('');location.hash=target;route(target);window.scrollTo(0,0)}
 const openTrip=(id,tab=0)=>{mode(tab);navigate(id)}
 function update(id,patch){save(prev=>prev.map(t=>t.id===id?{...upgrade(t),...(typeof patch==='function'?patch(upgrade(t)):patch)}:t))}
 function run(values,tab=0){
 if(!validAges(values)){notify('请先在出行人数中选择每名儿童的年龄');return}
 const {from,fromCode,people,rooms,childAges}=values
 setDefaults({from,fromCode,people,rooms,childAges})
 setV(values)
 const existing=tripRef.current.find(t=>sameSearch(t,values))
 if(existing){openTrip(existing.id,tab);return}
 const id='trip-'+Date.now(),pts=city(values.to)?.points||[]
 const trip=upgrade({...values,id,offers:[],stops:plan(pts,days(values)),notes:'',pace:3,loading:!pts.length})
 save(prev=>[trip,...prev]);openTrip(id,tab)
 if(!pts.length)nearby(values.to,AbortSignal.timeout(9500)).catch(()=>[]).then(points=>save(prev=>prev.map(t=>t.id===id?{...t,loading:false,...(!t.edited&&!t.discovered?.length&&points.length?{stops:withMeals(plan(points,days(t)),t.stops),wiki:points}:{})}:t)))
 }
 const isHome=page==='home',isFav=page==='saved',isGuide=page==='guides'
 const opts=[['home','探索'],['guides','旅行攻略'],['trips','我的行程']]
 const shown=isFav?cities.filter(c=>favs.includes(c.name)):isGuide?cards:[...cards.slice(start),...cards.slice(0,start)].slice(0,4)
 function toggle(c){let liked=favs.includes(c.name);fav(liked?favs.filter(n=>n!==c.name):[...favs,c.name]);notify(liked?'已取消收藏':'已收藏到我的收藏')}
 const currency=rates[money]?money:'CNY'
 return <>
 <a href="#content" className="skip" onClick={e=>{e.preventDefault();document.querySelector('main').focus()}}>跳到正文</a>
 <header ref={top}><div className="wrap bar">
 <Brand/>
 <nav>{opts.map(([name,title])=><a href={'#'+name} key={name} className={page===name||(name==='trips'&&active)?'active':''}>{title}</a>)}<a href={accountsURL} target="_blank" rel="noreferrer">平台登录</a></nav>
 <div className="row tools"><button onClick={()=>show(popup==='currency'?'':'currency')}><Globe size={18}/>{currency}<ChevronDown size={14}/></button><i/><a href="#saved" className={'row '+(isFav?'active':'')} aria-label="我的收藏"><Heart size={20} fill={isFav?'currentColor':'none'}/><span>我的收藏</span></a><button className="hamb" aria-label="菜单" aria-expanded={popup==='menu'} onClick={()=>show(popup==='menu'?'':'menu')}><Menu/></button></div>
 {popup==='currency'&&<div className="popover currencies"><strong>比价显示币种</strong>{['CNY','USD','EUR','JPY','HKD','GBP','THB'].map(k=><button key={k} disabled={!rates[k]} onClick={()=>{setMoney(k);show('')}}>{k} · {new Intl.DisplayNames('zh',{type:'currency'}).of(k)} {currency===k&&<Check size={16}/>}</button>)}<small>{rateDate?'参考汇率 · '+rateDate:'等待在线汇率，当前可用人民币'}</small></div>}
 {popup==='menu'&&<div className="popover mobileNav">{opts.map(([n,t])=><a href={'#'+n} onClick={()=>show('')} key={n}>{t}</a>)}<a href={accountsURL} target="_blank" rel="noreferrer">平台登录</a></div>}
 </div></header>
 <main id="content" tabIndex={-1}>
 {isHome&&<Explore {...{v,setV,run,tab,setTab}}/>}
 {(isHome||isGuide||isFav)&&<section className="wrap discover">
 <div className="row between sectionTitle"><h2>{isHome?'热门目的地':isGuide?'旅行攻略':'我的收藏'}</h2>
 {isHome?<div className="row arrows"><button className="allGuides" onClick={()=>navigate('guides')}>全部攻略 <ArrowUpRight size={15}/></button><button onClick={()=>setStart((start+cards.length-4)%cards.length)} aria-label="上一组"><ChevronLeft/></button><button onClick={()=>setStart((start+4)%cards.length)} aria-label="下一组"><ChevronRight/></button></div>:<button className="link" onClick={()=>navigate('home')}>返回探索 <ArrowRight size={17}/></button>}</div>
 {isGuide&&<p className="intro">选择目的地，查看每日路线和预约建议。可在行程中修改出行日期。</p>}
 <div className="cards">{shown.map(c=><article key={c.name} className="card"><button className="picture" onClick={()=>run({...v,to:c.name,toCode:undefined,fromCode:v.from===c.name?undefined:v.fromCode,from:v.from===c.name?'上海':v.from},isGuide?4:0)}><img src={'./img/'+c.img+'.webp'} alt={c.name}/><div className="photoText"><b>{c.name}</b><span>{c.country} <i/> <span lang="en">{c.en}</span></span></div></button>
 <button aria-label={'收藏'+c.name} aria-pressed={favs.includes(c.name)} onClick={()=>toggle(c)} className="like"><Heart size={19} fill={favs.includes(c.name)?'#ff405a':'none'}/></button></article>)}</div>
 {!shown.length&&<Empty text="点击目的地右上角的爱心，把想去的地方收藏在这里。" go={()=>navigate('home')}/>}

 </section>}
 {isHome&&<Deals v={v}/>}
 {page==='trips'&&<section className="wrap discover"><div className="row between sectionTitle"><h2>我的行程</h2><button className="primary small" onClick={()=>navigate('home')}><Plus size={16}/>新建行程</button></div>
 {!trips.length?<Empty text="搜索目的地后，行程和报价会保存在当前浏览器。" go={()=>navigate('home')}/>:<div className="tripList">{trips.map(t=><article key={t.id}><button className="row" onClick={()=>openTrip(t.id)}><img src={'./img/'+(city(t.to)?.img||'alps')+'.webp'} alt=""/><div><h3>{t.from} → {t.to}</h3><p>{t.start} 至 {t.end} · {party(t)} · {t.offers.length} 条报价</p></div></button><button aria-label="删除行程" onClick={()=>{if(confirm('删除这份行程及其全部报价？'))save(trips.filter(x=>x.id!==t.id))}}><Trash2 size={19}/></button></article>)}</div>}</section>}
 {active?<Workspace key={page} {...{t:active,mode,tab:workspaceTab,patch:p=>update(active.id,p),currency,rates,rateDate,notify,run,SearchBox,navigate}}/>:(!isHome&&!isGuide&&!isFav&&page!=='trips')&&<Empty text="当前浏览器没有这份行程。" go={()=>navigate('home')}/>}
 </main>
 <footer><div className="wrap row between"><span>Waygo 远行</span><span>数据仅保存在本机浏览器 · 价格及预约以平台确认为准</span></div></footer>
 {msg&&<div className="toast" role="status">{msg}</div>}
 </>
}
function Empty({text,go}){return <div className="empty"><BriefcaseBusiness size={38}/><p>{text}</p><button className="primary small" onClick={go}>探索目的地</button></div>}
createRoot(document.querySelector('#root')).render(location.origin===localService&&new URLSearchParams(location.search).has('accounts')?<Accounts/>:<App/>)
