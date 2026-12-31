const counts={万:1e4,亿:1e8,k:1e3,m:1e6}
export function metric(raw){
 const m=String(raw||'').replaceAll(',','').trim().match(/^(\d+(?:\.\d+)?)\s*([万亿km]?)\+?$/i)
 return m?Math.round(Number(m[1])*(counts[m[2].toLowerCase()]||1)):null
}
export function original(url){
 try{
  const {hostname:h,pathname:p,protocol}=new URL(url)
  if(protocol!=='https:')return false
  return /(^|\.)douyin\.com$/.test(h)&&/^\/video\/\d+/.test(p)||/(^|\.)xiaohongshu\.com$/.test(h)&&/^\/(explore|search_result)\/[a-z\d]+/i.test(p)||/(^|\.)instagram\.com$/.test(h)&&/^\/(reel|p)\/[\w-]+/.test(p)||h==='www.bilibili.com'&&/^\/video\/BV\w{10}/.test(p)
 }catch{return false}
}
export function highlights(row){
 const text=[row.description,row.title].filter(Boolean).join('。').replace(/https?:\/\/\S+/g,'').replace(/#[^\s#]+/g,'')
 const phrases=text.split(/[｜|。！!?？\n]+/).map(s=>s.trim()).filter(s=>s.length>=5&&s!==row.title&&!/广告|领券|推广|优惠码|订阅|关注我|粉丝|折扣|vx|感谢|商务|合作|购买链接|加群|点赞|投币/i.test(s))
 const point=phrases.filter(s=>/寺|美食|航站|机场|博物馆|酒店|古城|拍照|车站|地铁|公园|景区|门票|夜市|车票|交通|商圈|第.天|day\s*\d/i.test(s)).slice(0,2).join(' · ')
 const subjects=[[/米其林|餐厅|小吃|吃|美食/,'美食'],[/经典|天|路线|行程|自由行/,'路线'],[/酒店|住宿/,'住宿'],[/机场|交通|地铁/,'交通'],[/拍摄|拍照|机位/,'摄影'],[/预算|费用|多少钱/,'费用'],[/避坑|注意/,'避坑']].filter(([re])=>re.test(text)).map(x=>x[1])
 return (point||subjects.slice(0,4).join(' · ')||phrases[0]||'').slice(0,94)
}
export function ranked(rows,by='views'){
 const second=by==='views'?'likes':'views'
 const seen=new Set()
 return rows.filter(q=>original(q.url)&&q.title&&!seen.has(q.url.split('?')[0])&&seen.add(q.url.split('?')[0]))
  .sort((a,b)=>(b[by]??-1)-(a[by]??-1)||(b[second]??-1)-(a[second]??-1))
}
