import seedsText from '../db/ai.json?raw';
import rules from '../db/rules.json';

const PATCH='4.0.0', json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
let seeds;
const int=(n,lo=0,hi=1000000)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const known=(dict,key)=>typeof key==='string'&&Object.hasOwn(dict,key);
function requireValid(ok){if(!ok)throw new Error('invalid')}
export function validate(v){
 const {version,day,hero,wins,honor,gold,opened,today,food,fed,kills,mode,record,used,ultimate,rng,packs,units}=v;
 requireValid(version===PATCH&&int(day,1,15)&&int(hero,1,12)&&int(mode,0,1)&&int(honor,1,28)&&int(wins,0,9));
 requireValid(Array.isArray(record)&&record.length===day-1&&record.every(n=>int(n,-1,1))&&record.filter(n=>n===1).length===wins);
 const spent=28-record.reduce((sum,n,i)=>sum+(n===-1?i+1:0),0)-honor;
 requireValid(spent===0||hero===8&&spent>=0&&spent%2===0&&spent<=day*2);
 requireValid([gold,opened,today,food,fed,kills].every(n=>int(n))&&today<=opened&&food<=fed&&int(packs,0,hero===9?11:10)&&int(rng,0,4294967295));
 requireValid(typeof used==='boolean'&&typeof ultimate==='boolean'&&Array.isArray(units)&&units.length===5&&units.some(Boolean));
 const clean=units.map((x,i)=>{
  if(x===null)return null;
  const {id,a,h,keys,st,trait}=x;
  requireValid(known(rules.cards,id)&&int(a)&&int(h,1));
  const c=rules.cards[id];
  requireValid(Array.isArray(keys)&&keys.length<=12&&new Set(keys).size===keys.length&&keys.every(k=>c.k.includes(k)||['TAUNT','SHIELD','SWIFT'].includes(k)));
  requireValid((!x.holo&&!trait)||(x.holo===true&&known(rules.traits,trait)&&rules.traits[trait]!==c.f));
  requireValid(Array.isArray(st)&&st.length<=(x.holo?3:2)&&st.every((id,i)=>known(rules.stickers,id)&&(rules.stickers[id]||st.indexOf(id)===i)));
  const unit={id,a,h,u:-1-i,keys,st};
  if(x.holo)Object.assign(unit,{holo:true,trait});
  for(const k of ['pre','split','hatch'])if(x[k]===true)unit[k]=true;
  for(const k of ['g','q','ate','nights','bounty'])if(x[k]!=null){requireValid(int(x[k],0,k==='g'?6:1000000));unit[k]=x[k]}
  return unit;
 });
 return {version,day,hero,wins,honor,gold,opened,today,food,fed,kills,mode,record,used,ultimate,rng,packs,units:clean};
}
async function identity(id){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pack-monsters:arena:'+id));
 return 'P'+Array.from(new Uint8Array(bytes).slice(0,12),v=>v.toString(16).padStart(2,'0')).join('')
}
async function ensure(db,days){
 const rows=(await db.prepare('SELECT day,COUNT(*) AS n FROM arena WHERE patch=? GROUP BY day').bind(PATCH).all()).results;
 const need=days.filter(d=>!rows.some(r=>r.day===d&&r.n===100));
 if(!need.length)return;
 seeds??=JSON.parse(seedsText);
 const ops=need.map(d=>db.prepare(`INSERT OR IGNORE INTO arena(patch,day,slot,source,player,run,saved,snapshot)
 SELECT ?,?,CAST(key AS INTEGER),'ai',json_extract(value,'$.player'),json_extract(value,'$.player'),0,value FROM json_each(?)`)
 .bind(PATCH,d,JSON.stringify(seeds[d-1])));
 await db.batch(ops)
}
const allDays=Array.from({length:15},(_,i)=>i+1);
async function stats(db){
 const {results}=await db.prepare(`SELECT day,COUNT(*) AS total,SUM(source='human') AS humans,COUNT(DISTINCT player) AS players
 FROM arena WHERE patch=? GROUP BY day ORDER BY day`).bind(PATCH).all();
 return json({version:PATCH,days:results})
}
export async function arena(request,db,path){
 if(!db)return json({error:'no-db'},503);
 if(path==='/api/pool'&&request.method==='GET')return stats(db);
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'method'},405);
 const origin=request.headers.get('origin');
 if(origin&&origin!==new URL(request.url).origin)return json({error:'origin'},403);
 // The bootstrap operation can only fill missing slots with bundled, immutable seed records.
 if(path==='/api/pool/init'){await ensure(db,allDays);return stats(db)}
 if(path!=='/api/match')return json({error:'path'},404);
 const uid=request.headers.get('oai-authenticated-user-id');
 if(!uid)return json({error:'sign-in'},401);
 let v,run,prev,upload;
 try{
  const raw=await request.text();requireValid(raw.length<9000);
  const input=JSON.parse(raw);v=validate(input.snapshot);run=input.run;prev=input.previous||'';upload=input.uploadOnly===true;
  requireValid(typeof run==='string'&&/^[0-9a-f-]{32,36}$/.test(run)&&typeof prev==='string'&&prev.length<=64)
 }catch{return json({error:'invalid'},400)}
 const player=await identity(uid),d=v.day;
 await ensure(db,[d]);
 // D1 batch is transactional. Select from the existing pool before replacing one row.
 const draw=db.prepare(`SELECT snapshot,source FROM arena WHERE patch=? AND day=? AND player<>? AND player<>? ORDER BY random() LIMIT 1`).bind(PATCH,d,player,prev);
 const body={...v,player,name:'收藏師 '+player.slice(1,7).toUpperCase()};
 const insert=db.prepare(`UPDATE arena SET source='human',player=?,run=?,saved=?,snapshot=?
 WHERE patch=? AND day=? AND slot=(SELECT slot FROM arena WHERE patch=? AND day=? ORDER BY saved ASC,slot ASC LIMIT 1)
 AND NOT EXISTS (SELECT 1 FROM arena WHERE patch=? AND player=? AND run=? AND day=?)`)
 .bind(player,run,Date.now(),JSON.stringify(body),PATCH,d,PATCH,d,PATCH,player,run,d);
 const total=db.prepare("SELECT COUNT(*) AS total,SUM(source='human') AS humans FROM arena WHERE patch=? AND day=?").bind(PATCH,d);
 const [picked,updated,count]=await db.batch([draw,insert,total]);
 const hit=picked.results[0];
 return json({day:d,stored:!!updated.meta.changes,...count.results[0],opponent:upload||!hit?null:JSON.parse(hit.snapshot),source:hit?.source||'reserve'})
}
