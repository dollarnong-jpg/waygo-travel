const post=msg=>window.postMessage(msg,location.origin)
window.addEventListener('message',e=>{
 if(e.source!==window||e.origin!==location.origin)return
 const data=e.data
 if(data?.type==='waygo-hello')post({type:'waygo-ready'})
 else if(['waygo-open','waygo-source'].includes(data?.type)&&navigator.userActivation.isActive)chrome.runtime.sendMessage(data)
})
chrome.runtime.onMessage.addListener(msg=>{if(['waygo-quote','waygo-results'].includes(msg.type)&&location.hash==='#'+msg.trip){post(msg);return Promise.resolve(true)}})
post({type:'waygo-ready'})
