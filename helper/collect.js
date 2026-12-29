// Only run in tabs launched by an explicit batch query, on their original host.
// Collect displayed price snippets for confirmation, never form values or account information.
function collectOffers(){
 const money=/(CNY|RMB|US\$|HK\$|USD|HKD|JPY|GBP|EUR|THB|CN¥|¥|￥|€|£|\$|฿)\s*(\d[\d,.\s]*\d|\d)/i
 const codes={'US$':'USD','HK$':'HKD','€':'EUR','£':'GBP','฿':'THB','CN¥':'CNY',RMB:'CNY'}
 const rows=[],seen=new Set()
 for(const el of document.querySelectorAll('[data-testid*="price" i],[data-test*="price" i],[class*="price" i],[aria-label*="price" i],strong,b,span')){
 if(el.children.length>3||el.textContent.length>55||el.closest('del,s,form,header,footer,nav,[hidden],[aria-hidden=true]'))continue
 const text=el.textContent.trim(),match=text.match(money)
 if(!match||!el.getClientRects().length||getComputedStyle(el).textDecorationLine.includes('line-through'))continue
 const sym=match[1].toUpperCase(),digits=match[2].replace(/\s/g,'')
 if(!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(digits))continue
 const price=Number(digits.replaceAll(',',''))
 if(price<=0||price>1e8)continue
 let box=el
 for(let n=0;n<7&&box.parentElement&&box.innerText.length<42;n++)box=box.parentElement
 if(box.innerText.length>1200||box.querySelector('input[type=password]'))continue
 let title=(box.querySelector('h2,h3,h4,[data-testid="title"]')?.innerText||box.innerText).replace(/\s+/g,' ').trim().slice(0,105)
 if(!title||/@|登录|付款|支付|密码|login|sign in|password|account|checkout/i.test(title))continue
 const key=title+price
 if(seen.has(key))continue
 seen.add(key)
 rows.push({price,title,currency:codes[sym]||(/^[A-Z]{3}$/.test(sym)?sym:''),text:text.slice(0,55)})
 if(rows.length===12)break
 }
 return rows
}
