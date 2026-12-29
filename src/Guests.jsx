import React from 'react'
import {Users,ChevronDown,Minus,Plus} from 'lucide-react'
import {ages,validAges,party} from './search'
function Counter({title,description,value,min=0,max=16,update}){
 return <div className="row between guestCounter">
  <div>{title}{description&&<small>{description}</small>}</div>
  <div className="row">
   <button aria-label={'减少'+title} disabled={value<=min} onClick={()=>update(value-1)}><Minus size={16}/></button>
   <output>{value}</output>
   <button aria-label={'增加'+title} disabled={value>=max} onClick={()=>update(value+1)}><Plus size={16}/></button>
  </div>
 </div>
}
export default function Guests({v,change,open,toggle,close}){
 const kids=ages(v)
 const description=party(v)+' · '+v.rooms+' 间房'
 const short=kids.length?v.people+'大'+kids.length+'小':v.people+' 成人'
 function resize(n){
  change({childAges:n>kids.length?[...kids,null]:kids.slice(0,n)})
 }
 return <div className="field guests">
  <button aria-expanded={open} aria-label={'出行人数，'+(validAges(v)?description:'请选择儿童年龄')} onClick={toggle}>
   <Users/><span>出行人数<b>{short} · {v.rooms}间房</b></span><ChevronDown size={16}/>
  </button>
  {open&&<div className="popover guestPop" role="group" aria-label="旅客与房间">
   <Counter title="成人" value={v.people} min={1} update={people=>change({people,rooms:Math.min(people,v.rooms)})}/>
   <Counter title="儿童" description="0–17 岁，含婴儿" value={kids.length} update={resize}/>
   {kids.length>0&&<section className="kidAges">
    <small>按出发当天的年龄填写，未满 1 岁选 0 岁</small>
    <div>{kids.map((age,i)=><label key={i}>儿童 {i+1}
     <select aria-label={'儿童 '+(i+1)+' 年龄'} required value={age??''} onChange={e=>change({childAges:kids.map((v,j)=>j===i?Number(e.target.value):v)})}>
      <option value="" disabled>请选择年龄</option>
      {Array.from({length:18},(_,a)=><option key={a} value={a}>{a} 岁</option>)}
     </select>
    </label>)}</div>
   </section>}
   <Counter title="房间" min={1} max={v.people} value={v.rooms} update={rooms=>change({rooms})}/>
   <button className="primary small" disabled={!validAges(v)} onClick={close}>{validAges(v)?'确定':'请选好每名儿童的年龄'}</button>
  </div>}
 </div>
}
