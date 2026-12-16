'use strict'
const cloudbase = require('@cloudbase/node-sdk')
const crypto = require('crypto')
const app = cloudbase.init({env:cloudbase.SYMBOL_CURRENT_ENV})
const db = app.database()
const hash = value=>crypto.createHash('sha256').update(value).digest('hex').slice(0,32)
const version='pang-beta-1'
const menus=['豌杂面','牛肉面','辣子鸡拌面','老麻抄手','重庆小面','肥肠米线','杂酱米线','香菇鸡肉面','花生拌面','红油抄手','青菜卤蛋面','豌豆肥肠面']
const fixed=[[0,5],[0,3],[0,8],[10,11],[0,4],[14,15,11,4],[14,16,2],[0,6,8,2],[0,7,4],[10,11,4,12],[0,2,9],[0,5,15,4]]
const stores=['南山云城店','宝安洪浪北店','宝安啤酒小镇店','南山创维店']
function make(l,seed){
let rand=n=>Math.floor(((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)*n)
let shuffle=a=>{for(let j=a.length-1;j;j--){let k=rand(j+1);[a[k],a[j]]=[a[j],a[k]]}return a}
let hard=l>=2,width=[1,2,2,2][l],cap=[5,4,3,3][l],n=[3,15,26,30][l],q=[],bag=[]
for(let i=0;i<n;i++){
if(!bag.length)bag=shuffle(Array.from({length:hard?menus.length:5},(_,k)=>k))
let id=l?bag.pop():[4,0,1][i],items=fixed[id].slice()
if(id<3&&l){if(rand(4))items.push(4);if(rand(3))items.push(id===1?9:1)}
if(id===3)items.push(rand(2)?12:13)
q.push({id,items,left:items.slice()})}
const lanes=Array.from({length:4},()=>[]),path=[]
let blocks=q.map(o=>shuffle(o.items.slice()))
for(let i=0;i<n;i++){
 let a=blocks[i]
 if(i%2===0&&i+2<n&&l){
 let cnt=hard?(i<10?0:2):1
 for(let j=0;j<cnt;j++){
 let src=blocks[Math.min(i+2+j+(hard?rand(2):0),n-1)]
 if(src.length)a.splice(rand(a.length+1),0,src.shift())
 }}
 for(let k of a){
 let min=Math.min(...lanes.map(x=>x.length)),p=lanes.map((x,i)=>i).filter(i=>lanes[i].length<=min+2)
 if(hard&&i>=10)p=i%4<2?[0,1]:[0,1,2];if(hard&&i>=n-3)p=[0,1,2,3];let c=p[rand(p.length)];lanes[c].push(k);path.push(c)
 }}
return {lanes,q,width,cap,n,held:[],moves:0,extra:false,path,focus:0}}
function target(g,k){
 let a=g.q.slice(0,g.width)
 return a[g.focus]?.left.includes(k)?g.focus:a.findIndex(o=>o.left.includes(k))}
function move(g,i){
 let tray=i<0, k=tray?g.held[~i]:g.lanes[i][0],t=target(g,k)
 if(k==null||tray&&t<0)return
 if(tray)g.held.splice(~i,1);else g.lanes[i].shift()
 g.moves++
 if(t<0){g.held.push(k);return {k,t}}
 let o=g.q[t];o.left.splice(o.left.indexOf(k),1)
 if(o.left.length)return {k,t}
 if(g.q.length>g.width)g.q[t]=g.q.splice(g.width,1)[0];else g.q.splice(t,1)
 g.focus=0
 return {k,t,done:true}}
function verify(g){
 let z=JSON.parse(JSON.stringify(g))
 for(let i of g.path){
 if(z.held.length>=z.cap)return false
 move(z,i)
 let j
 while((j=z.held.findIndex(k=>target(z,k)>=0))>=0)move(z,~j)
 }
 return !z.q.length}
function deal(l,seed){for(let j=0;j<200;j++){let g=make(l,seed+j);if(verify(g)){delete g.path;return g}}return deal(2,2)}
const days=[121, 136, 192, 194, 250, 283, 320, 331, 418, 659, 675, 706, 925, 937, 981, 1066, 1189, 1261, 1269, 1287, 1356, 1377, 1405, 1615, 1619, 1701, 1702, 1829, 1857, 1904, 2089, 2308, 2396, 2433, 2469, 2570, 2604, 2614, 2657, 2774, 2807, 2984, 3034, 3058, 3215, 3229, 3239, 3560, 3566, 3846, 4030, 4098, 4219, 4370, 4441, 4513, 4532, 4567, 4661, 4705, 4713, 4940]
function week(now=Date.now()){
let date=new Date(now+28800000)
date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7)
return date.toISOString().slice(0,10)}

const check = (ok,code='INVALID')=>{if(!ok)throw Object.assign(new Error(code),{publicCode:code})}
const read = async (table,id)=>{
 const r=await db.collection(table).where({_id:id}).limit(1).get()
 check(Array.isArray(r.data),'DB_READ')
 return r.data[0]
}
async function insert(table,row){
 try{
  const r=await db.collection(table).add(row)
  check(!r.code,'DB_ADD')
  return row
 }catch(e){
  const old=await read(table,row._id)
  if(!old)throw e
  return old
 }
}
// Move is [source, preferred order]. Negative source = tray, u = undo, + = extra slot.
function replay(run,steps){
 check(Array.isArray(steps)&&steps.length<=800)
 let board=deal(run.level,run.seed),prev=null,undos=0,blocks=0
 for(const step of steps){
  check(board.q.length>0)
  if(step==='+'){
   check(!board.extra)
   board.extra=true;board.cap++
  }else if(step==='u'){
   check(prev)
   const extra=board.extra
   board=JSON.parse(prev);prev=null;undos++
   if(extra&&!board.extra){board.extra=true;board.cap++}
  }else{
   check(Array.isArray(step)&&step.length===2&&board.held.length<board.cap)
   const [i,f]=step
   check(Number.isInteger(i)&&i>=-4&&i<=3&&Number.isInteger(f)&&f>=0&&f<Math.min(board.width,board.q.length))
   board.focus=f
   prev=JSON.stringify(board)
   check(move(board,i))
   if(board.held.length>=board.cap)blocks++
  }
 }
 return {won:!board.q.length,served:board.n-board.q.length,blocked:board.held.length>=board.cap,
  moves:board.moves,extra:board.extra,undos,blocks}
}
async function publish(r){
 const id=hash([r.player,r.store,r.week].join('/'))
 const fields={name:r.name,t:r.t,at:r.at,run:r._id}
 const best=await insert('rankings',{_id:id,store:r.store,week:r.week,player:r.player,...fields})
 if(best.t>r.t){
  const res=await db.collection('rankings').where({_id:id,t:db.command.gt(r.t)}).update(fields)
  check(!res.code,'DB_UPDATE')
 }
}
async function main(e){
 const now=Date.now(),w=week(now)
 if(e.action==='health')return {ok:true,version,env:process.env.TCB_ENV||process.env.SCF_NAMESPACE,region:process.env.TENCENTCLOUD_REGION||process.env.SCF_REGION,week:w,stores,orders:deal(2,311).n,autoRewards:false}
 const uid=app.auth().getUserInfo().uid
 check(typeof uid==='string'&&uid.length>0,'LOGIN_REQUIRED')
 const player=hash('pang/'+uid)
 if(e.action==='board'){
  check(Number.isInteger(e.store)&&stores[e.store])
  const q=await db.collection('rankings').where({store:e.store,week:w}).orderBy('t','asc').orderBy('at','asc').limit(30).get()
  check(Array.isArray(q.data),'DB_READ')
  return {ok:true,week:w,rows:q.data.map(r=>({name:r.name,t:r.t,mine:r.player===player}))}
 }
 if(e.action==='visit'){
  await insert('players',{_id:player,createdAt:now,isTest:false})
  const day=new Date(now+28800000).toISOString().slice(0,10)
  await insert('events',{_id:hash(player+day),player,day,at:now,type:'active'})
  return {ok:true,version}
 }
 if(e.action==='start'){
  const {level,store,name,seed}=e
  check(Number.isInteger(level)&&level>=0&&level<=3)
  check(level===3?days.includes(seed):seed===[14,4,311][level])
  check(Number.isInteger(store)&&stores[store]&&typeof name==='string'&&name.trim()&&name.length<=8&&!/[<>\x00-\x1f]/.test(name))
  const id=crypto.randomBytes(16).toString('hex')
  const r=await db.collection('game_records').add({_id:id,player,level,stage:level+1,seed,
   store:level===2?store:null,shop:level===2?stores[store]:null,name:level===2?name.trim():'游客',start:now,status:'playing',version})
  check(!r.code,'DB_START')
  return {ok:true,id}
 }
 check(typeof e.id==='string'&&/^[a-f0-9]{32}$/.test(e.id))
 let r=await read('game_records',e.id)
 check(r&&r.player===player&&r.version===version,'RUN_NOT_FOUND')
 if(e.action==='event'){
  check(['share_click','blocked','undo','extra'].includes(e.type))
  check(Number.isInteger(e.seq)&&e.seq>=0&&e.seq<=800)
  await insert('events',{_id:hash(e.id+'/'+e.type+'/'+e.seq),player,at:now,type:e.type,run:e.id,stage:r.stage})
  return {ok:true}
 }
 check(e.action==='finish')
 if(r.status==='playing'){
  const stats=replay(r,e.steps)
  const t=now-r.start
  const review=stats.won&&(t<stats.moves*100||t>7200000)
  const status=stats.won?'won':stats.blocked?'lost':'abandoned'
  const out=await db.collection('game_records').where({_id:r._id,player,status:'playing'})
    .update({...stats,t,at:now,week:w,status,review,steps:e.steps.map(x=>Array.isArray(x)?x.join(','):x).join('|')})
  check(!out.code,'DB_UPDATE')
  r=await read('game_records',e.id)
  check(r&&r.status!=='playing','RETRY')
 }
 const ranked=r.level===2&&r.status==='won'&&!r.review
 if(ranked)await publish(r)
 return {ok:true,status:r.status,ranked,t:r.t,review:r.review,week:r.week}
}
exports.main=async event=>{
 try{return await main(event||{})}
 catch(err){if(!err.publicCode)console.error(err.code,err.message)
 return {ok:false,code:err.publicCode||'DB_ERROR'}}
}
