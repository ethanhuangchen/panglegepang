const assert=require('node:assert/strict')
const dbs={},db={command:{gt:v=>({gt:v})},collection(n){
 const table=dbs[n]??={}
 return {async add(r){assert(!table[r._id]);table[r._id]={...r};return {}},
 where(w){let rows=Object.values(table).filter(r=>Object.entries(w).every(([k,v])=>typeof v==='object'?r[k]>v.gt:r[k]===v))
 return {limit(){return this},orderBy(){return this},get:async()=>({data:structuredClone(rows)}),update:async fields=>{rows.forEach(r=>Object.assign(r,fields));return {}}}}}
}}
let uid='one',now=Date.parse('2026-12-16T10:00:00Z')
Date.now=()=>now
const sdk={init:()=>({auth:()=>({getUserInfo:()=>({uid})}),database:()=>db})}
const {main,make,verify,move,target,days,replay}=new Function('require','exports',require('fs').readFileSync('index.js','utf8')+';return {...exports,make,verify,move,target,days,replay}')(n=>n==='@cloudbase/node-sdk'?sdk:require(n),{})
function solve(level,seed){
 let g
 for(let i=0;i<200;i++){g=make(level,seed+i);if(verify(g))break}
 const steps=[]
 for(const i of g.path){steps.push([i,0]);move(g,i);let j;while((j=g.held.findIndex(k=>target(g,k)>=0))>=0){steps.push([~j,0]);move(g,~j)}}
 assert(replay({level,seed},steps).won)
 return steps
}
async function test(){
 console.log(await main({action:'health'}))
 solve(0,14);solve(1,4);days.forEach(seed=>solve(3,seed))
 const steps=solve(2,311)
 assert(replay({level:2,seed:311},[steps[0],'u','+',...steps]).won)
 const start=async(store=0)=>(await main({action:'start',level:2,store,name:'胖胖',seed:311})).id
 const board=async store=>(await main({action:'board',store})).rows
 const finish=async(id,t)=>{now+=t;return main({action:'finish',id,steps})}
 assert((await main({action:'visit'})).ok)
 let id=await start()
 uid='two';assert.equal((await finish(id,0)).code,'RUN_NOT_FOUND');uid='one'
 assert.equal((await main({action:'finish',id,steps:[[99,0]]})).code,'INVALID')
 assert((await finish(id,50000)).ranked)
 assert.equal((await finish(id,20000)).t,50000)
 assert((await finish(await start(),1000)).review)
 await finish(await start(),40000);await finish(await start(),60000)
 assert.deepEqual(await board(0),[{name:'胖胖',t:40000,mine:true}])
 assert.deepEqual(await board(1),[])
 for(let i=1;i<4;i++){await finish(await start(i),50000);assert.equal((await board(i)).length,1)}
 uid='two';await finish(await start(),70000);assert.equal((await board(0)).length,2)
 now=Date.parse('2026-12-20T16:00:00Z');assert.deepEqual(await board(0),[])
 console.log('OK',days.length,steps.length)
}
test()