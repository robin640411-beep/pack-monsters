
const assert=require('node:assert/strict'),data=require('../db/ai.json'),fs=require("fs");
const base='http://127.0.0.1:8328/api/';
const validate=eval(`(function(){const rules=require('../db/rules.json'),PATCH='4.0.0';${fs.readFileSync("worker/arena.mjs","utf8").split("const int=")[1].split("async function identity")[0].replace(/^/,'const int=').replace('export function','function')} return validate})()`)
for(let [i,rows] of data.entries()){
 assert.equal(rows.length,100);assert.equal(new Set(rows.map(x=>x.player)).size,100);
 for(let row of rows){assert.equal(row.day,i+1);validate(row)}
}
console.log('1500 valid snapshots');
async function call(path,body,user=''){
 let r=await fetch(base+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:{'Content-Type':'application/json','oai-authenticated-user-id':user}})
 return {status:r.status,...await r.json()}
}
async function main(){
 const snapshot=data[0][1],run=crypto.randomUUID();
 const bad=await call('match',{run,snapshot});assert.equal(bad.status,401);
 assert.equal((await call('match',{run,snapshot:{...snapshot,honor:0}},'X')).status,400);
 const rep=()=>call('match',{run,snapshot},'test-player');
 let r=await rep();assert.equal(r.total,100);assert.equal(r.stored,true);
 assert.equal((await rep()).stored,false);
 const before=(await call('pool')).days[0].humans;
 let same=crypto.randomUUID();
 const duplicate=await Promise.all(Array.from({length:10},()=>call('match',{run:same,snapshot},'another-player')));
 assert.equal(duplicate.filter(x=>x.stored).length,1);
 for(let i=0;i<102;i++){
  let a=await call('match',{run:crypto.randomUUID(),snapshot:data[0][i%100]},'player-'+i);
  assert.equal(a.total,100);assert.equal(a.humans,Math.min(100,before+i+2));
 }
 const first=await call('match',{run:crypto.randomUUID(),snapshot},'another-player');
 assert.equal(first.source,'human');assert.equal(first.opponent.day,1);
 for(let i=0;i<10;i++){
  let second=await call('match',{run:crypto.randomUUID(),snapshot,previous:first.opponent.player},'test-player');
  assert.notEqual(second.opponent.player,first.opponent.player);
 }
 const f=await call('pool/init',{});
 assert.equal(f.days[0].humans,100);assert(f.days.every(d=>d.total===100));
 console.log('Anonymous rejection, malformed input, concurrent retry, AI replacement, rollover, exclusion and non-destructive refresh passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})

