import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {homedir} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
const available=existsSync(join(homedir(),'Library/Application Support/Waygo/translation/lib/ctranslate2'))
const path=fileURLToPath(new URL('./translate.py',import.meta.url))
let worker
function start(){
 const child=spawn('/usr/bin/python3',['-I','-X','utf8','-u',path],{stdio:['pipe','pipe','ignore']})
 const state={child,requests:[]}
 const end=()=>{
  if(state===worker)worker=null
  clearTimeout(state.timer)
  for(const done of state.requests.splice(0))done('')
 }
 child.once('close',end);child.on('error',end);child.stdin.on('error',end)
 createInterface({input:child.stdout}).on('line',line=>{
  let value=''
  try{value=JSON.parse(line)}catch{}
  state.requests.shift()?.(value)
 })
 return state
}
export function translate(data){
 const {lang,text}=data
 if(!available||!(/^[a-z]{2}$/.test(lang))||typeof text!=='string'||!text.length||text.length>240)return ''
 const state=worker??=start()
 if(state.requests.length>=24)return ''
 clearTimeout(state.timer)
 state.timer=setTimeout(()=>{state.child.kill()},120000)
 return new Promise(resolve=>{
  const timer=setTimeout(()=>{state.child.kill();resolve('')},15000)
  state.requests.push(value=>{clearTimeout(timer);resolve(value)})
  state.child.stdin.write(JSON.stringify([lang,text])+'\n')
 })
}
