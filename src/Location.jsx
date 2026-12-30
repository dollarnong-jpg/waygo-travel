import React,{useState} from 'react'
import {Check,ChevronLeft,X} from 'lucide-react'
import {airportInfo,findCities,findAirports,nearbyAirports} from './geography'
import {iata,extras,cities} from './places'
import {airports} from './airports'

const popular={from:['上海','北京','广州','深圳','成都','香港'],to:['东京','巴黎','京都','曼谷','巴厘岛','新加坡']}
const labels=[...Object.keys(extras),...cities.map(c=>c.name)]
export default function Location({field:k,label,Icon,v,change,open,pop,close}){
 const [mode,toggle]=useState(false),[filter,type]=useState('')
 const codeKey=k+'Code',text=v[k].trim(),auto=iata(text),chosen=v[codeKey]||auto
 const editing=open===k
 function focus(){toggle(false);type('');pop(k)}
 function update(value){change({[k]:value,[codeKey]:undefined})}
 function pick(name,code){change({[k]:name,[codeKey]:code});close()}
 const input=val=>{update(val);focus()}
 const nearby=editing?nearbyAirports(text,auto):[]
 const local=editing?[...new Set([...(v[codeKey]?[v[codeKey]]:[]),...airports(text),...nearby.map(a=>a.code)])].map(c=>nearby.find(a=>a.code===c)||airportInfo(c)).filter(Boolean):[]
 const matches=editing&&text?findCities(text):[]
 const known=labels.filter(n=>text&&n.startsWith(text)&&!matches.some(r=>r.value===n))
 const fields=editing&&text?findAirports(text).filter(a=>!matches.some(r=>r.codes.includes(a.code))||a.code===text.toUpperCase()):[]
 function keydown(e){
  if(e.key!=='Enter'||e.nativeEvent.isComposing)return
  e.preventDefault()
  if(!auto&&matches.length===1&&!known.length)pick(matches[0].value)
  else close()
 }
 return <div className={'field '+k}>
  <label><Icon/><span>{label}{chosen&&<em className="fieldCode">{chosen}</em>}
   <input aria-label={label} value={v[k]} maxLength={60} placeholder="城市或机场" onFocus={e=>{focus();e.target.select()}} onClick={focus} onChange={e=>input(e.target.value)} onKeyDown={keydown}/>
  </span></label>
  {editing&&<div className="popover cities pickerPlaces">
   <header><strong>{mode?'选择机场':label}</strong><button aria-label="关闭地点选择" onClick={close}><X size={17}/></button></header>
   {mode?<><button className="placeLink" onClick={focus}><ChevronLeft size={14}/>保留城市 · {text}</button>
    <input autoFocus className="airportFilter" aria-label="另选机场" placeholder="输入城市、机场英文名或三字码" value={filter} maxLength={60} onChange={e=>type(e.target.value)}/>
    <section>
     {!filter&&<button onClick={()=>pick(text)}>自动匹配 {auto||'· 暂未匹配'}{!v[codeKey]&&<Check size={15}/>}</button>}
     {(filter?findAirports(filter):local).map(a=><button key={a.code} onClick={()=>pick(text,a.code)}>
      <div><b>{a.code} · {a.name||a.country}</b><small>{a.airport}</small></div>
      {a.km!=null&&<em>约 {a.km} km</em>}{v[codeKey]===a.code&&<Check size={15}/>}
     </button>)}
     {filter&&!findAirports(filter).length&&<small>未找到匹配机场，可尝试三字码</small>}
    </section><small>距离为市中心至机场的直线距离。仅更改航班查询。</small>
   </>:<>
    <input className="mobilePlace" aria-label={'输入'+label} value={v[k]} onFocus={e=>e.target.select()} onChange={e=>input(e.target.value)} maxLength={60} onKeyDown={keydown}/>
    {text&&<button className="placeLink" onClick={()=>{type('');toggle(true)}}>{chosen?'航班 · '+chosen:'未匹配机场'}　{chosen?'更换机场':'单独选择机场'} ›</button>}
    {text&&<section>
     {known.slice(0,3).map(n=><button key={n} onClick={()=>pick(n)}>{n}<em>{iata(n)}</em></button>)}
     {matches.map((r,i)=><button key={r.value+i} onClick={()=>pick(r.value)}><div>{r.zh||r.en}<small>{r.country}{r.zh?' · '+r.en:''}</small></div><em>{iata(r.value)||r.codes[0]}</em></button>)}
     {fields.slice(0,3).map(a=><button key={a.code} onClick={()=>pick(a.name||a.code,a.code)}><div>{a.name||a.airport}<small>{a.country} · {a.airport}</small></div><em>{a.code}</em></button>)}
     {!matches.length&&!known.length&&!fields.length&&<button onClick={close}>使用「{text}」搜索附近酒店和景点</button>}
    </section>}
    {(!text||auto)&&<div>{popular[k].map(n=><button key={n} onClick={()=>pick(n)}>{n}</button>)}</div>}
    <small>支持中文、英文和机场三字码 · <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a></small>
   </>}
  </div>}
 </div>
}
