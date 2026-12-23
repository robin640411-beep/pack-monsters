
"use strict";
const canSync=()=>!location.hostname.endsWith('.github.io')&&(location.protocol==='https:'||['127.0.0.1','localhost'].includes(location.hostname));
const standard=()=>!s.training&&[0,1].includes(s.mode)&&!s.mods.length;
let matching=false,retrying=false;
async function api(path,body,timeout=5000){
 if(!canSync()||navigator.onLine===false)throw Error('offline');
 const controller=new AbortController(),to=setTimeout(()=>controller.abort(),timeout);
 try{
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined,signal:controller.signal});
  if(!r.ok)throw Error('HTTP'+r.status);
  return await r.json()
 }finally{clearTimeout(to)}
}
function offlinePool(day){
 const entries=globalThis.PM_AI[day-1].filter(v=>v.player!==s.previousPlayer);
 return pick(entries)
}
function openArena(ghost,source,stats=null){
 s.previousPlayer=ghost.player||'';
 s.fight=battle(ghost);s.frame=0;s.phase='battle';
 s.fight.source=source;s.fight.stats=stats;
 s.encounters??=[];s.encounters.push({name:ghost.name,source,day:s.day});
 note('第 '+s.day+' 夜　'+source+' · '+ghost.name)
}
function submitLater(payload){
 const id=payload.run+'-'+payload.snapshot.day;
 meta.pending??={};meta.pending[id]={...payload,uploadOnly:true};
}
async function syncPending(){
 if(retrying||!canSync()||!meta.pending||navigator.onLine===false)return;
 retrying=true;
 try{
  for(const [id,packet] of Object.entries(meta.pending)){
   try{let r=await api('match',packet);if(r.total!==100)break;delete meta.pending[id];save()}
   catch(e){if(e.message!=='HTTP400')break;delete meta.pending[id];save()}
  }
 }finally{retrying=false}
}
async function multiplayer(){
 if(matching)return;
 target='';paused=false;
 if(!standard()||!team().length||!canSync()){night();render();return}
 matching=true;
 if(!s.awaiting){
  dusk();
  s.runKey??=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  s.awaiting={run:s.runKey,snapshot:snapshot(),previous:s.previousPlayer||''};
  save()
 }
 Duel.waiting();
 let ghost,source,stats=null;
 try{
  const r=await api('match',s.awaiting);
  if(r.total!==100||r.day!==s.day||r.opponent&&r.opponent.day!==s.day)throw Error('invalid response');
  ghost=r.opponent;source=ghost?(r.source==='human'?'真人陣容':'雲端 AI'):'備用 AI';
  stats={humans:r.humans,total:r.total};
 }catch(e){
  if(e.message!=='HTTP400'){submitLater(s.awaiting);toast('暫用本機 AI，連線後會補傳陣容')}
  else toast('陣容未通過雲端檢查，本場改用本機 AI');
  source='本機 AI'
 }
 delete s.awaiting;matching=false;
 openArena(ghost||offlinePool(s.day),source,stats);render()
}
async function poolDialog(){
 pop('同日對戰池',`<p>正在讀取 15 天的陣容…</p>`,'pool');
 let data,online=false;
 try{
  await syncPending();
  data=await api('pool');
  if(data.days?.length!==15||data.days.some(d=>d.total!==100))data=await api('pool/init',{},12000);
  online=data.days.length===15&&data.days.every(d=>d.total===100)
 }catch{}
 if(dialog!=='pool')return;
 if(!online)data={days:globalThis.PM_AI.map((rows,i)=>({day:i+1,humans:0,total:rows.length}))};
 const players=sum(data.days,d=>d.humans),count=sum(data.days,d=>d.total),queued=Object.keys(meta.pending||{}).length;
 const isPages=location.hostname.endsWith('.github.io');
 pop('同日對戰池',`<div class="poolHero"><b>${online?'雲端陣容':isPages?'1–15 天 AI 模擬對戰池':'本機備用陣容'}</b><strong>${count.toLocaleString('en-US')}</strong><div>真人 ${players}　·　AI ${count-players}</div></div>
 <p class="muted">${online?'標準與排位每晚記錄匿名陣容，從當天 100 筆中隨機抽取對手，排除自己與前一天的對手。':isPages?'已內建 AI 模擬真實玩家留下的 Day 1–15 完整對戰陣容（每日 100 筆，共 1,500 筆），每晚依天數隨機配對。':'目前僅顯示本機 AI，連線後可查看雲端對戰池。'}${queued?'　待補傳 '+queued+' 筆。':''}</p>
 <table><thead><tr><th>天數</th><th>真人</th><th>AI</th><th>總數</th></tr></thead><tbody>
 ${data.days.map(d=>`<tr class="${s&&d.day===s.day?'currentDay':''}"><th>Day ${d.day}</th><td>${d.humans}</td><td>${d.total-d.humans}</td><td>${d.total}</td></tr>`).join('')}</tbody></table>
 <p class="muted">新隊伍先替換 AI，滿 100 筆真人後更新最早的紀錄。若無可配對的其他玩家，會從當天 AI 備份抽取。每日挑戰、沙盒與練習不會上傳。</p>
 ${btn('pool',ic('RefreshCw',17)+'重新讀取','tiny')}`,'pool')
}
window.addEventListener('online',syncPending);
window.addEventListener('pageshow',syncPending);

