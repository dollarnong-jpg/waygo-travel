import {pairs,routeURL} from '../src/airports.js'
const chinese={Guangzhou:'广州',Shanghai:'上海',Shenzhen:'深圳',Fuzhou:'福州',Ningbo:'宁波',Xiamen:'厦门',Hangzhou:'杭州',Beijing:'北京',Chongqing:'重庆',Tianjin:'天津',Chengdu:'成都',Macau:'澳门','Hong Kong':'香港',Hanoi:'河内',Singapore:'新加坡',Bangkok:'曼谷',Seoul:'首尔',Taipei:'台北','Kuala Lumpur':'吉隆坡',Dubai:'迪拜',Doha:'多哈',Istanbul:'伊斯坦布尔'}
export function parseRoute(text,a,b){
 const lines=text.split('\n').map(l=>l.trim()).filter(Boolean)
 const i=lines.indexOf(a),j=lines.indexOf(b)
 if(i<0||j<=i||!text.includes(a+' to '+b))return
 const date=text.match(/Last updated on:\s*([A-Za-z]+ \d+, \d{4})/)?.[1]
 const source={a,b,date,url:routeURL(a,b)}
 const direct=text.match(/Flight time\s+(?:(\d+) hours?(?: and )?)?\s*(?:(\d+) minutes?)?/i)
 if(/Direct flights from /i.test(text)&&direct&&(direct[1]||direct[2])){
  return {...source,options:[{minutes:Number(direct[1]||0)*60+Number(direct[2]||0),via:''}]}
 }
 const options=[]
 for(const [,city,h,m] of text.matchAll(/^via ([^\r\n]{1,65})\s+(\d{1,2})h\s*(\d\d)/gm)){
  const via=chinese[city.trim()]||city.trim()
  if(Number(m)<60&&!options.some(x=>x.via===via))options.push({via,minutes:+h*60+(+m)})
 }
 if(options.length)return {...source,options:options.slice(0,3)}
}
async function leg(context,a,b){
 const p=await context.newPage()
 try{
  const response=await p.goto(routeURL(a,b),{waitUntil:'domcontentloaded',timeout:11500})
  await p.getByText(/Stopover options|Flight schedule/i).first().waitFor({timeout:6500}).catch(()=>{})
  if(response?.ok())return parseRoute(await p.locator('body').innerText({timeout:2500}),a,b)
 }catch{}finally{await p.close().catch(()=>{})}
}
export async function routeGuide(page,t){
 const list=pairs(t)
 if(!list.length)return {rows:[],status:'请核对城市或输入机场三字码'}
 const routes=[]
 const deadline=Date.now()+22000
 for(const [a,b] of list){
  if(Date.now()>deadline)break
  const [out,back]=await Promise.all([leg(page.context(),a,b),leg(page.context(),b,a)])
  if(out||back)routes.push({a,b,out,back})
 }
 return {status:routes.length?'已获取航线参考':'暂无航线资料',routes,rows:[]}
}
