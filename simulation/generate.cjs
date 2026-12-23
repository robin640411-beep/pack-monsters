
const fs=require('node:fs'),assert=require('node:assert/strict');
eval(['db','game','battle','roster'].map(k=>fs.readFileSync('public/'+k+'.js','utf8')).join('\n')+'\n('+simulate.toString()+')()')
function simulate(){
 let seed=88231;
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const any=a=>a[Math.floor(rand()*a.length)];
 const ratings=x=> x.id?x.a+x.h+1.4*tier(x)+x.st.length*3+(x.holo?6:0)+x.keys.reduce((p,k)=>p+(['SWIFT','SHIELD'].includes(k)?2.5:0),0)+Number(faction(x)===s.pref)*1.4+(x.id==='drg_01'?2:0):typeof x==='string'?S[x].tier+4:1;
 function stamps(){
  while(s.evo.length)stamp(any(s.evo[0].opts))
 }
 function unpack(){
  while(s.phase==='pack'){
   openPack();
   const order=s.pack.cards.map((x,i)=>({i,score:ratings(x)+(x.id?all().filter(y=>y.id===x.id&&!y.holo).length*4:0)+rand()*s.risk}));
   s.selected=order.sort((a,b)=>b.score-a.score).slice(0,s.pack.k).map(v=>v.i);
   accept();stamps()
  }
 }
 function arrange(){
  let a=all().sort((a,b)=>ratings(b)-ratings(a)),items=s.hand.filter(x=>!x.id);
  let active=a.splice(0,5);
  active.sort((x,y)=>Number(y.keys.includes('SWIFT'))-Number(x.keys.includes('SWIFT'))||y.a-x.a);
  s.board=active;while(s.board.length<5)s.board.push(null);
  s.hand=[...items,...a]
 }
 function shopAI(){
  unpack();arrange();
  if(s.hero===8&&s.honor>15&&s.day<6){s.honor-=2;s.cost=(s.cost||0)+2;earn(3);s.used=true}
  for(let p of [...s.hand].filter(x=>x.kind==='pack')){remove(p);s.pack=p;s.phase='pack';unpack()}
  if(s.prize){s.prize=false;s.pack=pack(4,3,[s.pref]);s.phase='pack';unpack()}
  if(s.hero===12&&!s.ultimate&&s.day>=4&&(s.day>=6||s.shop.some(x=>x.k===3))){
   s.ultimate=true;range(3).forEach(i=>purchase(i,true));nextPack();unpack()
  }
  for(let turn=0;turn<10;turn++){
   arrange();
   let expendable=s.hand.filter(x=>x.id&&x.id!=='neu_05'&&all().filter(y=>y.id===x.id).length===1).at(-1);
   if(expendable&&(s.hand.length>6||s.gold===2&&s.day>2)){sell(expendable);continue}
   let offers=s.shop.map((p,i)=>p&&price(p)<=s.gold&&[i, (p.m===5?(team().length<4?0:1.4):p.k*3)+Number(p.r.includes(s.pref))*1.5+rand()*2-price(p)*.15]).filter(Boolean).sort((a,b)=>b[1]-a[1]);
   if(offers.length&&offers[0][1]>0){
    let i=offers[0][0],p=s.shop[i];
    if(s.hero===7&&!s.used&&p.k<3&&p.m!==5&&s.gold>=price(p)+2){s.gold-=2;s.used=true;p.k++;p.n+=2}
    if(p.m===5&&team().length<3)offers=[];
    else{assert(purchase(i));nextPack();unpack();continue}
   }
   if(s.gold>=reroll()+3&&s.refresh<3){refresh();continue}
   break
  }
  arrange();
  if(s.hero===11&&!s.ultimate&&s.day>=2&&s.hand.length<maxHand()){
   let x=team().find(x=>!x.holo&&tier(x)<=4);if(x){give(card(x.id));s.ultimate=true;merge();stamps()}
  }
  arrange();let x=team().find(y=>!y.holo);
  if(s.voucher&&x){s.voucher=false;evolve(x);stamps()}
  for(let f of [...s.hand].filter(x=>x.kind==='snack')){
   let y=any(team().slice(0,3));if(y){remove(f);feed(y,f)}
  }
  for(let id of [...s.stash]){
   let y=team().find(z=>z.st.length<slots(z)&&(!z.st.includes(id)||S[id].stackable));
   if(y&&paste(y,id))s.stash.splice(s.stash.indexOf(id),1)
  }
  arrange();dusk()
 }
 const byDay=range(15).map(()=>[]),counts=range(15).map(()=>0);
 let runs=0,champions=0,expired=0,final=0;
 while(counts.at(-1)<115){
  let bots=range(320).map(()=>{
   newRun(0,'M4-'+(++runs));s.pref=any(races);s.risk=rand()*6+1;choose(any(s.choices));return s
  });
  for(let d=0;d<15&&bots.length;d++){
   let entries=[];
   for(let b of bots){
    s=b;shopAI();assert(s.day===d+1&&s.wins<10&&s.honor>0&&team().length);
    const row={...snapshot(),player:s.seed,name:'AI '+s.seed.slice(3),pref:s.pref};
    entries.push(row);
    assert.equal(s.honor,28+sum(s.record.map((x,i)=>x===-1?-(i+1):0),x=>x)-(s.cost||0));
    let i=counts[d]++;let slot=i<100?i:Math.floor(rand()*(i+1));if(slot<100)byDay[d][slot]=row
   }
   
   for(let i=0;i<bots.length;i++){
    s=bots[i];let choices=entries.filter(o=>o.player!==s.seed&&o.player!==s.prev);
    if(!choices.length)choices=byDay[d].filter(o=>o.player!==s.seed&&o.player!==s.prev);
    assert(choices.length);
    let opponent=any(choices);s.prev=opponent.player;s.fight=battle(opponent,true);s.phase='battle';finish();
    if(s.over){if(s.wins===10)champions++;else if(!s.honor)expired++;else final++}else tomorrow()
   }
   bots=bots.filter(b=>!b.over&&b.day===d+2)
  }
  if(runs%1600===0)console.log(runs,counts.join(','));
  if(runs>100000)throw Error('Not enough final-day survivors')
 }
 assert.equal(champions+expired+final,runs);
 const report={runs,champions,eliminated:expired,dayLimit:final,eligibleByDay:counts,retained:byDay.map(a=>a.length)};
 console.log(report);
 fs.writeFileSync('simulation/report.json',JSON.stringify(report,null,2));
 fs.writeFileSync('db/ai.json',JSON.stringify(byDay));
 fs.writeFileSync('public/ai.js','globalThis.PM_AI='+JSON.stringify(byDay)+';');
}

