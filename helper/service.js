importScripts("collect.js")
const valid=['flight.qunar.com', 'touch.qunar.com', 'touch.piao.qunar.com', 'www.headout.com','www.google.com','flights.ctrip.com','www.trip.com','www.skyscanner.net','www.kayak.com','www.booking.com','www.agoda.com','www.hotels.com','www.airbnb.com','hotels.ctrip.com','www.meituan.com','www.klook.com','you.ctrip.com','www.getyourguide.com','www.viator.com']
const store=chrome.storage.session
function safe(p){
 try{const u=new URL(p.url);return [1,2,3].includes(p.kind)&&u.protocol==='https:'&&valid.includes(u.hostname)}catch{return false}
}
chrome.runtime.onMessage.addListener((msg,sender)=>{
 if(!sender.tab?.url?.startsWith('https://dollarnong-jpg.github.io/waygo-travel/')||!/^trip-\d+$/.test(msg.trip))return
 const record=p=>({source:sender.tab.id,trip:msg.trip,name:p.name,kind:p.kind,host:new URL(p.url).hostname})
 if(msg.type==='waygo-source'&&safe(msg.link))store.set({latest:record(msg.link)})
 if(msg.type==='waygo-open'&&Array.isArray(msg.links))launch(msg.links.slice(0,10).filter(safe),record)
})
async function launch(links,record){
 for(const p of links){
 const tab=await chrome.tabs.create({url:p.url,active:false})
 await store.set({[tab.id]:record(p)})
 }
}
chrome.tabs.onRemoved.addListener(id=>store.remove(String(id)))
async function status(tabId,text){
 await chrome.action.setBadgeText({tabId,text})
 await chrome.action.setBadgeBackgroundColor({tabId,color:'#006ddb'})
}
chrome.action.onClicked.addListener(async tab=>{
 try{
 const id=String(tab.id),saved=await store.get([id,'latest'])
 const info=saved[id]||saved.latest
 const u=new URL(tab.url)
 if(!info||info.host!==u.hostname)return status(tab.id,'来源?')
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>({text:window.getSelection().toString().trim().slice(0,80),title:document.title})})
 const m=result.text.replace(/[,，\s]/g,'').match(/\d+(?:\.\d{1,2})?/g)
 if(m?.length!==1)return status(tab.id,'选价')
 const currency=result.text.match(/USD|CNY|HKD|JPY|THB|GBP|EUR/i)?.[0].toUpperCase()||({'€':'EUR','£':'GBP','$':'USD','฿':'THB'})[result.text.match(/[€£$฿]/)?.[0]]||'CNY'
 const ok=await chrome.tabs.sendMessage(info.source,{...info,type:'waygo-quote',price:m[0],title:result.title,url:u.origin+u.pathname,currency})
 if(!ok)return status(tab.id,'行程?')
 await chrome.tabs.update(info.source,{active:true})
 await status(tab.id,'✓')
 }catch{await status(tab.id,'重试')}
})
chrome.tabs.onUpdated.addListener(async (id,change,tab)=>{
 if(change.status!=='complete'||!tab.url)return
 const key=String(id),info=(await store.get(key))[key]
 if(!info||info.collected||new URL(tab.url).hostname!==info.host||/captcha|account|checkout|login|payment|profile/i.test(new URL(tab.url).pathname))return
 await store.set({[key]:{...info,collected:true}})
 try{
 for(const delay of [2800,5200,8500]){
 await new Promise(resolve=>setTimeout(resolve,delay))
 const now=await chrome.tabs.get(id)
 if(!now.url||new URL(now.url).hostname!==info.host||/captcha|account|checkout|login|payment|profile/i.test(new URL(now.url).pathname))return
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:id},func:collectOffers})
 if(result.length){
 await chrome.tabs.sendMessage(info.source,{type:'waygo-results',trip:info.trip,kind:info.kind,name:info.name,rows:result})
 await status(id,'✓')
 return
 }
 }
 await status(id,'选价')
 }catch{}
})
