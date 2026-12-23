"use strict";
// One clock for the cards, code-driven particles, captions and audio. Rendering never consumes the game's RNG.
const Duel=(()=>{

 const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x)),mix=(a,b,p)=>a+(b-a)*p,seg=(x,a,b)=>clamp((x-a)/(b-a)),ease=t=>1-(1-t)**3;
 const TAU=2*Math.PI,rose='#ff557c',aqua='#51f4ff',gold='#ffe344',ink='#11091e',white='#fffbed';
 const paint={dragon:'#ff9324',goo:'#aeff45',clockwork:'#55faff',arcade:'#3bfcff',dicefolk:'#ff76ed',spirit:'#cf8fff',sweet:'#ff96c2',dino:'#a5ff74',neutral:gold};
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let stage=null,diorama=null,raf=0,heldCard=false,carry=null,t0=0;
 let vfxRng=2463534242;
 function rnd(){vfxRng^=vfxRng<<13;vfxRng^=vfxRng>>>17;vfxRng^=vfxRng<<5;return (vfxRng>>>0)/4294967296}
 const rr=(a,b)=>a+(b-a)*rnd();

 // --- Code-Driven Physics Particle Engine ---
 let particles=[];
 function clearParticles(){particles.length=0}
 function spawnP(p){
  if(particles.length>420)particles.splice(0,particles.length-380);
  particles.push({
   x:p.x,y:p.y,vx:p.vx||0,vy:p.vy||0,ax:p.ax||0,ay:p.ay||0,
   drag:p.drag??0.96,size:p.size??4,endSize:p.endSize??0.4,
   life:p.life??0.45,age:0,color:p.color||gold,core:p.core||white,
   shape:p.shape||'orb',rot:p.rot??rnd()*TAU,vrot:p.vrot??0,
   glow:p.glow!==false,sway:p.sway||0,phase:rnd()*TAU,
   tx:p.tx,ty:p.ty,pull:p.pull||0
  })
 }
 function emitBurst(x,y,count,color,opts={}){
  const spMin=opts.spMin??65,spMax=opts.spMax??240,lifeMin=opts.lifeMin??0.28,lifeMax=opts.lifeMax??0.62;
  const shapes=opts.shapes||['spark','orb','diamond'];
  for(let i=0;i<count;i++){
   const a=opts.angle!=null?opts.angle+rr(-(opts.spread??0.6),opts.spread??0.6):rnd()*TAU;
   const sp=rr(spMin,spMax);
   spawnP({
    x:x+rr(-4,4),y:y+rr(-4,4),
    vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,
    ay:opts.gravity??110,drag:opts.drag??0.93,
    size:rr(opts.szMin??2.5,opts.szMax??6.5),endSize:opts.endSize??0.3,
    life:rr(lifeMin,lifeMax),
    color:i%4===0?(opts.alt||white):color,core:white,
    shape:shapes[i%shapes.length],vrot:rr(-9,9),glow:opts.glow!==false
   })
  }
 }
 function emitRingWave(x,y,count,color,rx=1,ry=1,speed=190,life=0.46){
  for(let i=0;i<count;i++){
   const a=(i/count)*TAU+rr(-0.08,0.08),sp=speed*rr(0.82,1.18);
   spawnP({
    x,y,vx:Math.cos(a)*sp*rx,vy:Math.sin(a)*sp*ry,
    drag:0.9,size:rr(3,5.8),endSize:0.4,life:life*rr(0.8,1.15),
    color:i%3?color:white,shape:i%2?'spark':'orb',glow:true
   })
  }
 }
 function emitCharge(x,y,color,count=2){
  for(let i=0;i<count;i++){
   const a=rnd()*TAU,dist=rr(22,44);
   spawnP({
    x:x+Math.cos(a)*dist,y:y+Math.sin(a)*dist,
    vx:-Math.cos(a)*rr(55,95),vy:-Math.sin(a)*rr(55,95),
    tx:x,ty:y,pull:6.5,drag:0.92,
    size:rr(2.2,4.6),endSize:0.6,life:rr(0.18,0.3),
    color:i%2?color:white,shape:'orb',glow:true
   })
  }
 }
 function emitColumn(x,y,color,count=22,dir=-1){
  for(let i=0;i<count;i++){
   spawnP({
    x:x+rr(-24,24),y:y+rr(-14,22),
    vx:rr(-26,26),vy:dir*rr(55,165),ay:dir*40,drag:0.96,
    size:rr(2.5,5.5),endSize:0.3,life:rr(0.36,0.72),
    color:i%3?color:white,shape:i%2?'star':'orb',sway:rr(12,28),glow:true
   })
  }
 }
 function emitVortex(x,y,color,count=28){
  for(let i=0;i<count;i++){
   const a=(i/count)*TAU+rr(-0.2,0.2),dist=rr(26,56);
   spawnP({
    x:x+Math.cos(a)*dist,y:y+Math.sin(a)*dist,
    vx:-Math.sin(a)*85-Math.cos(a)*55,vy:Math.cos(a)*85-Math.sin(a)*55,
    tx:x,ty:y,pull:9,drag:0.93,
    size:rr(2.4,5.2),endSize:0.2,life:rr(0.32,0.55),
    color:i%3?color:'#f5d0fe',shape:'orb',glow:true
   })
  }
 }
 function emitVenom(x,y){
  emitBurst(x,y,24,'#9aff3b',{alt:'#b95cff',spMin:40,spMax:155,gravity:240,drag:0.94,szMin:3,szMax:6.8,shapes:['droplet','orb'],lifeMin:0.32,lifeMax:0.64});
  emitColumn(x,y,'#b8ff6b',10,-1)
 }
 function emitIce(x,y){
  emitBurst(x,y,26,'#7ce8ff',{alt:'#ffffff',spMin:45,spMax:160,gravity:25,drag:0.92,szMin:3,szMax:6.4,shapes:['crystal','diamond','star'],lifeMin:0.35,lifeMax:0.68})
 }
 function emitShieldBreak(x,y){
  emitBurst(x,y,30,aqua,{alt:'#ffffff',spMin:75,spMax:235,gravity:230,drag:0.95,szMin:3.2,szMax:6.8,shapes:['crystal','diamond','spark'],lifeMin:0.32,lifeMax:0.64})
 }
 function emitSweep(a,b){
  const steps=24;
  for(let i=0;i<steps;i++){
   const u=i/(steps-1),px=mix(a.x,b.x,u),py=mix(a.y,b.y,u)+Math.sin(u*Math.PI)*18;
   spawnP({
    x:px+rr(-5,5),y:py+rr(-8,8),
    vx:(b.x-a.x)*rr(0.4,1.1)+rr(-35,35),vy:rr(-85,45),
    ay:90,drag:0.9,size:rr(3.5,7.2),endSize:0.4,life:rr(0.24,0.48),
    color:i%3===0?white:i%2?'#ff7b33':gold,shape:'spark',glow:true
   })
  }
 }
 function emitDeath(x,y,color){
  emitBurst(x,y,24,color,{alt:'#ff9f52',spMin:35,spMax:150,gravity:-55,drag:0.93,szMin:3,szMax:6.5,shapes:['square','orb','diamond'],lifeMin:0.36,lifeMax:0.74});
  emitColumn(x,y,'#ffd180',12,-1)
 }
 function emitDodge(x,y,dir){
  emitBurst(x,y,16,'#d9f7ff',{alt:aqua,angle:dir>0?0:Math.PI,spread:0.75,spMin:50,spMax:145,gravity:0,drag:0.9,szMin:2.5,szMax:5,shapes:['orb','spark'],lifeMin:0.22,lifeMax:0.42})
 }
 function emitConfetti(w,h,count=36){
  const palette=[gold,aqua,rose,'#98ff7b','#d896ff',white];
  for(let i=0;i<count;i++){
   const fromLeft=i%2===0;
   spawnP({
    x:fromLeft?w*0.18:w*0.82,y:h*0.35,
    vx:(fromLeft?1:-1)*rr(40,185),vy:rr(-220,-75),
    ay:240,drag:0.97,size:rr(4,7.5),endSize:rr(3.5,6),
    life:rr(0.75,1.35),color:palette[i%palette.length],
    shape:'confetti',vrot:rr(-11,11),sway:rr(22,46),glow:false
   })
  }
 }
 function stepParticles(dt){
  if(dt<=0)return;
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i];
   p.age+=dt;
   if(p.age>=p.life){particles.splice(i,1);continue}
   if(p.pull&&p.tx!=null){
    p.vx+=(p.tx-p.x)*p.pull*dt*10;
    p.vy+=(p.ty-p.y)*p.pull*dt*10;
   }
   p.vx+=p.ax*dt;p.vy+=p.ay*dt;
   const d=Math.pow(p.drag,dt*60);
   p.vx*=d;p.vy*=d;
   p.x+=p.vx*dt+(p.sway?Math.sin(p.age*9+p.phase)*p.sway*dt:0);
   p.y+=p.vy*dt;
   p.rot+=p.vrot*dt;
  }
 }
 function drawParticles(g){
  if(!particles.length)return;
  g.save();
  for(const p of particles){
   const u=clamp(p.age/p.life),fade=u<0.12?u/0.12:1-Math.pow((u-0.12)/0.88,1.55);
   const sz=mix(p.size,p.endSize,u);
   if(sz<=0.15||fade<=0.01)continue;
   g.save();
   g.globalAlpha=clamp(fade);
   g.globalCompositeOperation=p.glow?'lighter':'source-over';
   g.translate(p.x,p.y);
   if(p.shape==='spark'){
    const ang=Math.atan2(p.vy,p.vx),sp=Math.hypot(p.vx,p.vy),len=Math.max(sz*1.8,Math.min(28,sp*0.095));
    g.rotate(ang);
    const grad=g.createLinearGradient(-len,0,sz,0);
    grad.addColorStop(0,p.color+'00');grad.addColorStop(0.65,p.color);grad.addColorStop(1,p.core);
    g.strokeStyle=grad;g.lineWidth=Math.max(1.4,sz*0.72);g.lineCap='round';
    g.beginPath();g.moveTo(-len,0);g.lineTo(sz*0.6,0);g.stroke();
   }else if(p.shape==='orb'){
    const r=sz*1.9;
    const grad=g.createRadialGradient(0,0,0,0,0,r);
    grad.addColorStop(0,p.core);grad.addColorStop(0.38,p.color);grad.addColorStop(1,p.color+'00');
    g.fillStyle=grad;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();
   }else if(p.shape==='droplet'){
    g.globalCompositeOperation='source-over';
    g.fillStyle=p.color;g.strokeStyle='#1c0a2e';g.lineWidth=1.4;
    g.beginPath();g.arc(0,0,sz,0,TAU);g.fill();g.stroke();
    g.fillStyle='rgba(255,255,255,0.75)';g.beginPath();g.arc(-sz*0.3,-sz*0.3,sz*0.32,0,TAU);g.fill();
   }else if(p.shape==='crystal'||p.shape==='diamond'){
    g.rotate(p.rot);
    g.fillStyle=p.color;g.strokeStyle=white;g.lineWidth=1;
    g.beginPath();g.moveTo(0,-sz*1.45);g.lineTo(sz*0.8,0);g.lineTo(0,sz*1.45);g.lineTo(-sz*0.8,0);g.closePath();
    g.fill();g.stroke();
   }else if(p.shape==='star'){
    g.rotate(p.rot);
    g.fillStyle=p.color;
    g.beginPath();
    for(let k=0;k<8;k++){
     const r=k%2?sz*0.42:sz*1.5,a=k*Math.PI/4;
     if(!k)g.moveTo(Math.cos(a)*r,Math.sin(a)*r);else g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    g.closePath();g.fill();
   }else if(p.shape==='square'){
    g.rotate(p.rot);
    g.fillStyle=p.color;g.fillRect(-sz,-sz,sz*2,sz*2);
   }else if(p.shape==='confetti'){
    g.globalCompositeOperation='source-over';
    g.rotate(p.rot);
    g.fillStyle=p.color;
    g.fillRect(-sz*0.55,-sz*0.95,sz*1.1*Math.cos(p.age*12+p.phase),sz*1.9);
   }
   g.restore();
  }
  g.restore();
 }

 function stopClock(){cancelAnimationFrame(raf);raf=0;t0=0}
 function reset(){stopClock();clearParticles();diorama?.destroy();diorama=null;typeof Board!=='undefined'&&Board.resetSession();stage=null;carry=null;heldCard=false}
 function remember(){
  const board=$('.store .board');
  if(board)carry={top:board.getBoundingClientRect().top,market:$('.store .market')?.cloneNode(true),at:performance.now()}
 }
 function waiting(){
  const shop=$('.store');
  if(!shop){app.innerHTML=`<div class="stage matchWait"><h2>${ic('Swords')} 第 ${s.day} 夜　配對中</h2></div>`;return}
  shop.classList.add('sending');
  const msg=document.createElement('strong');msg.className='finding';msg.innerHTML=ic('Swords')+' 正在抽取同日對手';
  shop.append(msg)
 }
 function screen(){
  const {frames,ghost,source}=s.fight,frame=frames[s.frame];
  function teamBar(d){
   const count=frame.B[d].filter(Boolean).length;
   return `<div class="teamline side${d}"><span>${ic(d?'Ghost':'Swords',17)} ${d?esc(ghost.name):heroes[s.hero-1].name+' · 我方'}</span>
    <div class="roster" aria-label="存活 ${count} 隻">${range(5).map(i=>`<i class="${i<count?'alive':''}"></i>`).join('')}</div>
    <small>${d?esc(source||'歷史陣容'):`戰況 ${s.frame+1}/${frames.length}`}</small></div>`
  }
  const row=d=>`<div class="board side side${d}">${frame.B[d].map((x,i)=>`<div class="socket">${x?`<button data-act="inspect:f${d}${i}" data-ref="f${d}${i}" data-u="${x.u}" class="unit">${face(x)}</button>`:''}</div>`).join('')}</div>`;
  const pair=typeof Board!=='undefined'?Board.resolvePair(frames[0].B[0],frames[0].B[1],s.day):{top:'river',bot:'river'};
  const topT=typeof Board!=='undefined'?Board.THEMES[pair.top]:null,botT=typeof Board!=='undefined'?Board.THEMES[pair.bot]:null;
  return `<div class="stage fight">${hud()}${teamBar(1)}
   <div class="mat" data-top="${pair.top}" data-bot="${pair.bot}">
    <canvas class="dioramaLayer" aria-hidden="true"></canvas>
    <div class="dioramaSlot topZone">${topT?`<span class="dioramaTag">${topT.badge} ${topT.name}</span>`:''}</div>
    <div class="playmat">
     <div class="arenaLogo">${mark()}</div>
     ${row(1)}
     <div class="space"></div>
     ${row(0)}
    </div>
    <div class="dioramaSlot botZone">${botT?`<span class="dioramaTag">${botT.badge} ${botT.name}</span>`:''}</div>
    <canvas class="burstLayer" aria-hidden="true"></canvas>
   </div>
   ${teamBar(0)}
   <div class="ticker"><div class="actionName"></div><div class="detailLine"></div><div class="meter"><i style="width:${100*(s.frame+1)/frames.length}%"></i></div></div>
   <div class="ctrl"><button data-act="pause"></button><button data-act="speed"></button>${btn('log',ic('ScrollText',18)+'紀錄')}${btn('skip',ic('SkipForward',18)+(s.frame===frames.length-1?'結算':'跳過'))}</div>
   </div>`
 }
 function makeStage(){
  const root=$('.fight'),mat=root.querySelector('.mat'),canvas=mat.querySelector('canvas.burstLayer'),ctx=canvas.getContext('2d');
  diorama?.destroy();
  diorama=typeof Board!=='undefined'?Board.create(mat,mat.dataset.top,mat.dataset.bot):null;
  const frames=s.fight.frames,index=s.frame,now=frames[index],next=frames[index+1],fx=next?.fx||[],attack=next?.from!=null;
  const has=k=>fx.some(e=>e[0]===k),ev=k=>fx.filter(e=>e[0]===k);
  const players=new Map(),after=new Map(),before=now.B.flat().filter(Boolean);
  for(const x of before)players.set(x.u,{x,el:mat.querySelector(`[data-u="${x.u}"]`)});
  if(next)for(const x of next.B.flat().filter(Boolean))after.set(x.u,x);
  for(const [,,id] of ev('break'))if(players.has(id))players.get(id).broken=true;
  const actor=players.get(next?.from),target=players.get(next?.to),strike=!!(actor&&target);
  const contact=has('impact')||(!next?.fx&&strike&&!next.log.some(t=>t.includes('閃避')));
  const isDodge=has('dodge')||(!next?.fx&&next?.log.some(t=>t.includes('閃避')));
  const late=attack&&now.B.some(a=>a.filter(Boolean).length===1);
  const finisher=next&&next.B.some(a=>a.every(x=>!x)),ending=!next;
  const combo=has('combo')||next?.title.startsWith('連擊'),crit=ev('impact')[0]?.[3]===2;
  const dice=ev('dice'),casts=ev('shot'),opener=index===0;
  const reduced=reduce();
  const flow=!late&&!finisher&&strike&&index>=9;
  const intro=opener?950:0,wind=dice.length?560:casts.length&&strike?230:0;
  const launch=intro+wind;
  const impact=launch+(strike?510:250),freeze=finisher?128:64;
  const duration=ending?650:impact+freeze+(strike?715:fx.length?610:140);
  const post=new Set(),hitIndex=fx.findIndex(e=>e[0]==='impact'||e[0]==='dodge');
  if(hitIndex>=0&&!reduced)for(const [kind,,dst] of fx.slice(hitIndex+1)){
   if(kind==='shot'&&dst!==actor?.x.u&&dst!==target?.x.u)post.add(dst)
  }
  const beforePos=carry;carry=null;
  if(opener&&beforePos?.market&&!reduced&&performance.now()-beforePos.at<150){
   const out=beforePos.market;out.classList.add('retire');out.inert=true;root.append(out)
  }
  if(opener)clearParticles();
  const scene={root,mat,canvas,ctx,index,now,next,post,hitIndex,players,after,actor,target,fx,ev,has,opener,attack,contact,isDodge,late,finisher,ending,combo,crit,dice,casts,reduced,flow,
   intro,launch,impact,freeze,duration,elapsed:0,beforePos,hitPlayed:false,windPlayed:false,labels:false,fired:new Set(),lastEmit:0};
  layout(scene);
  if(actor&&target){
   actor.el.classList.add('striking');target.el.classList.add('marked');
   mat.style.setProperty('--signal',actor.x.d?rose:aqua)
  }
  mat.classList.toggle('climax',!!finisher&&!reduced);
  if(ending)mat.classList.add('settled');
  updateCaption(scene);
  return scene
 }
 function layout(m){
  const r=m.mat.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  m.w=r.width;m.h=r.height;m.canvas.width=Math.round(r.width*dpr);m.canvas.height=Math.round(r.height*dpr);
  m.ctx.setTransform(dpr,0,0,dpr,0,0);
  diorama?.measure();
  const slots=Array.from(m.mat.querySelectorAll('.socket'),n=>{
   const b=n.getBoundingClientRect();return {x:b.left+b.width/2-r.left,y:b.top+b.height/2-r.top,w:b.width,h:b.height}
  });
  m.slots=slots;m.size=slots[0].w;m.dy=m.beforePos?m.beforePos.top-r.top-slots[5].y+slots[5].h/2:0;
  for(const v of m.players.values()){
   v.p=slots[(1-v.x.d)*5+v.x.pos];v.live=v.p
  }
 }
 function updateCaption(m){
  const {root,next,now,actor,target,ending,crit,isDodge,contact,has}=m;
  const label=x=>x.label||C[x.id].name;
  const start=m.elapsed<m.intro;
  let title=ending?['戰敗','平手','勝利'][s.fight.win+1]:start?now.title:next.title;
  let chip=start?'開戰':ending?'終局':actor?(actor.x.d?'對手':'我方'):'開場';
  if(!start&&!ending&&actor&&target){
   const effect=has('snipe')?'狙擊':m.combo?'連擊':crit?'暴擊':contact||isDodge?'撞擊':'施放技能';
   title=`${label(actor.x)}　${effect}${contact||isDodge?'　'+label(target.x):''}`
  }
  const tags=[['break','破盾'],['sweep','橫掃'],['stomp','踐踏'],['ice','冰凍'],['venom','劇毒'],['revive','復活'],['leech','吸血'],['save','鎖血'],['silence','沉默'],['dodge','閃避'],['banish','放逐'],['execute','處決'],['reflect','反射']];
  const key=tags.filter(([k])=>has(k)).map(([,n])=>n);
  const logs=(next||now).log||[];
  const detail=start?'雙方就位':ending?`共 ${s.fight.strikes} 次碰撞`:m.elapsed<m.impact?(m.dice.length&&m.elapsed<m.launch?'幸運擲骰':has('snipe')?'鎖定後排':m.combo?'連續出擊':m.finisher?'決勝一擊':m.flow?'自動加速':actor?'蓄力出擊':'結算開場能力'):
    [...key,...logs.filter(v=>!key.some(k=>v.includes(k)))].slice(0,3).join(' · ')||'雙方交鋒';
  const name=root.querySelector('.actionName');
  name.innerHTML=`<b class="side${actor?.x.d||0}">${chip}</b><span>${esc(title)}</span>`;
  name.classList.toggle('wide',title.length>14);
  root.querySelector('.detailLine').textContent=detail;
  m.labels=phase(m)
 }
 function phase(m){
  return m.elapsed<m.intro?'intro':m.elapsed<m.launch?'prepare':m.elapsed<m.impact?'wind':'hit'
 }
 function controls(m){
  const {root}=m;
  root.classList.toggle('frozenTime',paused||!!dialog||document.hidden);
  root.querySelector('[data-act="pause"]').innerHTML=ic(paused?'Play':'Pause',18)+(paused?'繼續':'暫停');
  const speed=root.querySelector('[data-act="speed"]');speed.innerHTML=(m.flow&&!paused?'⚡ ':'')+meta.speed+'×';
  speed.classList.toggle('fast',m.flow&&!paused)
 }
 function sync(){
  stopClock();
  if(home||s?.phase!=='battle'||!$('.fight'))return;
  if(!stage||stage.root!==$('.fight')||s.frame!==stage.index)stage=makeStage();
  if(paused&&stage.opener&&stage.elapsed<680)stage.elapsed=680;
  controls(stage);
  paintFrame(stage,0);
  if(!paused&&!dialog&&!document.hidden&&!heldCard)raf=requestAnimationFrame(tick)
 }
 function tick(t){
  const m=stage;
  if(!m||paused||dialog||home||document.hidden||heldCard||s.phase!=='battle')return;
  const elapsed=m.elapsed;
  let rate=m.flow?Math.max(3.4,meta.speed):m.late?1:meta.speed;
  if(elapsed<m.intro)rate=1.1;
  else if(m.ending)rate=1;
  else if(m.finisher)rate=elapsed>m.impact-155&&elapsed<m.impact+m.freeze+120 ? .65 : 1.15;
  else if(elapsed>=m.impact&&elapsed<m.impact+m.freeze)rate=Math.min(rate,1.35);
  else if(m.dice.length&&elapsed<m.launch)rate=Math.min(rate,1.3);
  const rawDt=t0?Math.min(55,Math.max(0,t-t0)):16;
  t0=t;
  m.elapsed+=rawDt*rate;
  if(m.elapsed>=m.duration){
   if(m.ending){ghostReplay=false;finish();beep(430,.28,s.fight.win>0?1190:145)}
   else s.frame++;
   render();return
  }
  if(elapsed<m.impact&&m.elapsed>=m.impact)m.elapsed=m.impact;
  paintFrame(m,rawDt/1000);raf=requestAnimationFrame(tick)
 }
 function touch(v){
  if(!stage||heldCard===v)return;heldCard=v;
  if(v)stopClock();else sync()
 }
 document.addEventListener('visibilitychange',()=>{if(stage){heldCard=false;sync()}});
 window.addEventListener('resize',()=>{if(stage){layout(stage);paintFrame(stage,0)}});

 function pos(g,p,a=0,z=1){g.translate(p.x,p.y);if(a)g.rotate(a);if(z!==1)g.scale(z,z)}
 function xy(a,b,t){return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}}
 function poly(g,points,fill,stroke=null,width=2){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();
  if(stroke){g.lineJoin='round';g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  g.fillStyle=fill;g.fill()
 }
 function text(g,txt,size,c=white,stroke=ink,width=4){
  g.font=`1000 ${size}px "Arial Black", "PingFang TC", system-ui, sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.lineJoin='round';g.strokeStyle=stroke;g.lineWidth=width;g.strokeText(txt,0,0);g.fillStyle=c;g.fillText(txt,0,0)
 }
 function particleMissile(g,a,b,t,c,emit){
  if(t<0||t>1)return;
  const at=k=>{const p=xy(a,b,k);p.x+=Math.sin(k*Math.PI)*(a.x>b.x?22:-22);return p};
  const p=at(t);
  if(emit){
   for(let i=0;i<2;i++){
    spawnP({
     x:p.x+rr(-3,3),y:p.y+rr(-3,3),
     vx:rr(-28,28),vy:rr(-28,28),drag:0.9,
     size:rr(2.6,5.4),endSize:0.3,life:rr(0.16,0.28),
     color:i?c:white,shape:i?'orb':'spark',glow:true
    })
   }
  }
  // Luminous comet particle core
  g.save();g.globalCompositeOperation='lighter';
  const grad=g.createRadialGradient(p.x,p.y,0,p.x,p.y,15);
  grad.addColorStop(0,white);grad.addColorStop(0.35,c);grad.addColorStop(1,c+'00');
  g.fillStyle=grad;g.beginPath();g.arc(p.x,p.y,15,0,TAU);g.fill();
  g.restore()
 }
 function diceRoll(m,t){
  const g=m.ctx,rolls=m.dice.slice(0,3),n=rolls.length;
  if(t<0||t>=1||!n)return;
  const side=Math.min(39,m.size*.61),appear=seg(t,0,.27),shift=seg(t,.72,1);
  for(const [j,entry] of rolls.entries()){
   const vals=entry[3],best=vals.indexOf(Math.max(...vals));
   for(let i=0;i<vals.length;i++){
    const won=i===best,x=m.w/2+(i-(vals.length-1)/2)*(side+9),y=m.h/2+(j-(n-1)/2)*(side+8);
    const roll=m.reduced?1:seg(t,.035*i,.46+.035*i);
    if(won&&t>.5&&!m.reduced&&!m.fired.has('dice'+j)){
     m.fired.add('dice'+j);
     emitBurst(x,y,16,gold,{alt:white,spMin:45,spMax:145,gravity:50,szMin:2.2,szMax:5,shapes:['star','orb']})
    }
    g.save();g.globalAlpha=(won?1:1-.7*seg(t,.45,.63))*(1-shift);
    pos(g,{x,y:m.reduced?y:y-18*Math.sin(roll*Math.PI)},m.reduced?0:(1-roll)*5.8,m.reduced?1:(.4+.6*ease(appear))*(won&&t>.5?1.16:1));
    const r=side/2;g.fillStyle=won&&t>.5?gold:'#9d58ff';g.strokeStyle=ink;g.lineWidth=3;
    g.beginPath();if(g.roundRect)g.roundRect(-r,-r,side,side,7);else g.rect(-r,-r,side,side);g.fill();g.stroke();
    g.strokeStyle=white;g.lineWidth=1.5;g.strokeRect(3-r,3-r,side-6,side-6);
    text(g,roll===1?vals[i]:1+Math.floor(roll*12)%6,side*.66,won&&t>.5?ink:white,ink,1);
    g.restore()
   }
  }
 }
 function banner(m,txt,t,c){
  if(t<0||t>=1)return;
  if(!m.reduced&&!m.fired.has('ban:'+txt)){
   m.fired.add('ban:'+txt);
   emitBurst(m.w/2,m.h/2,txt==='VS'?24:18,c,{alt:txt==='VS'?aqua:white,spMin:80,spMax:240,gravity:40,szMin:2.4,szMax:5.4,shapes:['spark','star','orb']})
  }
  let g=m.ctx,k=seg(t,0,.25),y=seg(t,.8,1);
  g.save();pos(g,{x:m.w/2,y:m.h/2},-.085,m.reduced?1:(.6+.4*ease(k)+.15*Math.sin(k*Math.PI)));
  g.globalAlpha*=seg(t,0,.12)*(1-y);
  const w=txt==='VS'?54:78;
  poly(g,[[-w-6,19],[-w+8,-22],[w+9,-19],[w-8,22]],ink,c,2.5);
  g.transform(1,0,-.14,1,0,0);text(g,txt,txt==='VS'?46:28,c,ink,6);g.restore()
 }

 function localTime(m,id,elapsed){
  return m.post.has(id)?(elapsed-220)*1.48:elapsed
 }
 function moveCards(m,t,age,emit){
  const {actor:a,target:b,players,after,finisher,freeze}=m;
  let reach=0;
  if(a&&b&&!m.reduced&&(m.contact||m.isDodge)){
   const rush=seg(t,.39,1),back=seg(age,freeze+10,freeze+392);
   reach=(-.068*Math.sin(seg(t,0,.54)*Math.PI)+.79*rush*rush)*(1-ease(back))-.039*Math.sin(seg(age,freeze+285,freeze+545)*Math.PI)
  }
  for(const [id,v] of players){
   const {el,p,x}=v,up=x.d?1:-1;
   let dx=0,dy=0,angle=0,scale=1,alpha=1,flash=0;
   const entering=m.opener&&m.elapsed<m.intro;
   if(!m.reduced&&entering){
    const z=seg(m.elapsed,65*x.pos,65*x.pos+350);
    if(x.d){dy=-m.h*.54*(1-z)**2+9*Math.sin(z*Math.PI*2);angle=(1-z)*16*(x.pos%2?1:-1);alpha=seg(z,.05,.47)}
    else dy=m.dy*(1-ease(seg(m.elapsed,0,470)))
   }
   if(!m.reduced&&v===a&&b){
    dx=(b.p.x-p.x)*reach;dy=(b.p.y-p.y)*reach;
    const amount=seg(t,.03,.36)*(1-seg(age,freeze,freeze+400));
    angle=amount*(clamp(dx/10,-11,11)+Math.sin(t*TAU)*6)*up;
    scale+=amount*(.17-.085*seg(t,.5,1));
    // Particle charge during windup (replaces red line & reticle!)
    if(emit&&t>0.06&&t<0.45){
     const col=m.combo?gold:m.has('snipe')?'#ff6b6b':x.d?rose:aqua;
     emitCharge(p.x+dx,p.y+dy,col,m.combo?3:2);
    }
    // Particle rush trail during lunge
    if(emit&&t>0.46&&t<=1&&age<freeze+60){
     const col=m.combo?gold:paint[C[x.id]?.faction]||(x.d?rose:aqua);
     for(let i=0;i<(m.combo?4:2);i++){
      spawnP({
       x:p.x+dx+rr(-p.w*0.35,p.w*0.35),y:p.y+dy+rr(-p.h*0.25,p.h*0.25),
       vx:(p.x-b.p.x)*rr(0.25,0.65)+rr(-30,30),vy:(p.y-b.p.y)*rr(0.25,0.65)+rr(-30,30),
       drag:0.9,size:rr(2.5,5.5),endSize:0.3,life:rr(0.18,0.34),
       color:i%2?col:white,shape:m.combo?'star':'spark',glow:true
      })
     }
    }
   }
   if(v===b&&m.isDodge&&!m.reduced){
    const slide=Math.sin(seg(m.elapsed,m.impact-180,m.impact+380)*Math.PI);
    const dir=p.x<m.w/2?1:-1;
    dx=dir*p.w*.78*slide;angle=slide*17;alpha=1-slide*.54;
    if(m.elapsed>=m.impact-120&&!m.fired.has('dodge')){
     m.fired.add('dodge');emitDodge(p.x,p.y,dir)
    }
   }
   const future=after.get(id),broken=v.broken;
   const local=localTime(m,id,age-freeze)+freeze;
   if(m.next&&local>=0){
    if(m.next.damage[id]||broken){
     const recoil=seg(local,freeze/2,freeze+267);
     flash=1-seg(local,freeze,freeze+120);
     if(!m.reduced&&v!==a){
      const bounce=Math.sin(recoil*Math.PI)*Math.exp(-recoil);
      dy-=up*22*bounce;angle+=Math.sin(recoil*TAU)*9;scale-=bounce*.15
     }
    }
    if(!future){
     const q=seg(local,freeze+150,freeze+500);
     alpha*=1-q;
     if(!m.reduced){scale*=1-q*q*.95;angle+=q*(x.pos%2?-31:31);dy+=up*19*q}
    }else if(x.pos!==future.pos&&!m.reduced){
     const at=m.slots[(1-x.d)*5+future.pos];dx+=(at.x-p.x)*ease(seg(age,0,freeze+435))
    }
    if(broken&&local>freeze&&!future?.shield)el.querySelector('.card').classList.remove('bubble');
    if(local>freeze+100&&!v.updated){
     v.updated=true;
     const hp=el.querySelector('.hp'),atk=el.querySelector('.atk');
     if(future){hp.textContent=future.h;atk.textContent=future.a}
     else if(m.next.damage[id])hp.textContent='0'
    }
   }
   if(v===a&&!entering){
    const pad=p.w*.5*scale+Math.abs(Math.sin(angle*Math.PI/180))*p.h*.5+6;
    dx=clamp(p.x+dx,pad,m.w-pad)-p.x
   }
   v.live={x:p.x+dx,y:p.y+dy};
   el.style.transform=`translate3d(${dx}px,${dy}px,0) rotate(${angle}deg) scale(${scale})`;
   el.style.opacity=alpha;
   el.style.pointerEvents=alpha<.1?'none':'';
   el.style.filter=flash&&!m.reduced?`brightness(${1+flash*1.1})`:v===a&&age<120?'drop-shadow(0 0 7px var(--signal))':''
  }
  if(m.ending||m.reduced)return;
  for(const [id,x] of after)if(!players.has(id)){
   let q=seg(age,freeze+300,freeze+592),p=m.slots[(1-x.d)*5+x.pos];
   if(q===0)continue;
   if(!m.incoming)m.incoming=new Map();
   if(!m.incoming.has(id)){
    const e=document.createElement('div');e.className='coming';e.innerHTML=face(x);
    m.mat.append(e);m.incoming.set(id,e);
    emitColumn(p.x,p.y,'#6fffdc',18,-1);
   }
   const el=m.incoming.get(id);
   Object.assign(el.style,{width:p.w+'px',left:p.x-p.w/2+'px',top:p.y-p.h/2+'px',opacity:Math.min(1,3*q),transform:`scale(${ease(q)+.16*Math.sin(q*Math.PI)}) rotate(${(1-q)*16}deg)`});
  }
 }
 function popLabel(m,v,txt,t,c,size=19,offset=0){
  if(t<0||t>=1||!v)return;
  let g=m.ctx,k=seg(t,0,.24),side=v.x.d?1:-1;
  const zoom=m.reduced?1:.74+.26*ease(k)+.31*Math.sin(k*Math.PI);
  const y=v.live.y+side*(offset+(m.reduced?10:30*ease(t)));
  g.save();g.globalAlpha=1-seg(t,.68,1);
  const pad=Math.min(m.w/2,txt.length*size*.51*zoom+3);
  pos(g,{x:clamp(v.live.x,pad,m.w-pad),y:clamp(y,17,m.h-17)},m.reduced?0:-.09,zoom);
  text(g,txt,size,c,ink,Math.max(4,size*.19));g.restore()
 }
 function effects(m,age,emit){
  const {ctx:g,actor:a,target:b,next,players,after,freeze,finisher,reduced}=m;
  const get=id=>players.get(id);
  const impactAt=age<freeze?0:age-freeze;
  const color=m.has('venom')?'#aeff38':m.has('break')?aqua:m.has('ice')?'#7ddfff':gold;
  const hit=age>=0;
  if(!reduced){
   const hitIndex=m.hitIndex;
   let bolts=0;
   for(const [i,[kind,src,dst,data]] of m.fx.entries()){
    let v=get(dst),from=get(src);
    if(kind==='shot'&&from&&v&&bolts++<10){
     const pre=i<hitIndex||hitIndex<0;
     const start=pre?(m.dice.length?m.intro+390:m.intro):m.impact+freeze;
     const travel=(m.elapsed-start)/(pre&&a?300:220),c=paint[data]||aqua;
     if(src!==dst&&travel>=0&&travel<=1)particleMissile(g,from.p,v.p,travel,c,emit);
     if(travel>=1&&!m.fired.has('shot'+i)){
      m.fired.add('shot'+i);
      emitBurst(v.p.x,v.p.y,18,c,{spMin:55,spMax:175,gravity:60,szMin:2.4,szMax:5.4})
     }
    }
    if(!hit||!v)continue;
    const p=v.live,q=localTime(m,dst,impactAt)/475;
    if(q<0)continue;
    const key='fx:'+i+':'+kind;
    if(kind==='leech'&&from&&q>=0&&q<=1){
     particleMissile(g,from.p,p,q,'#ff4674',emit);
     if(q>0.85&&!m.fired.has(key)){m.fired.add(key);emitColumn(p.x,p.y,'#ff6996',14,-1)}
     continue;
    }
    if(m.fired.has(key))continue;
    if(kind==='break'){m.fired.add(key);emitShieldBreak(p.x,p.y)}
    else if(kind==='banish'){m.fired.add(key);emitVortex(p.x,p.y,'#c084fc',30)}
    else if(kind==='revive'||kind==='rewind'||kind==='save'){m.fired.add(key);emitColumn(p.x,p.y,gold,24,-1)}
    else if(kind==='death'&&q>.22){m.fired.add(key);emitDeath(p.x,p.y,paint[C[v.x.id]?.faction]||'#ff9f52')}
    else if(kind==='stomp'){m.fired.add(key);emitRingWave(p.x,p.y,38,'#ffa03a',1.4,0.48,255,0.52)}
    else if(kind==='sweep'&&from){m.fired.add(key);emitSweep(from.p,v.p)}
    else if(kind==='venom'){m.fired.add(key);emitVenom(p.x,p.y)}
    else if(kind==='ice'){m.fired.add(key);emitIce(p.x,p.y)}
   }
   if(hit&&a&&b&&m.contact&&!m.fired.has('impact')){
    m.fired.add('impact');
    const imp=xy(a.p,b.p,.9);
    const big=finisher||m.crit;
    emitBurst(imp.x,imp.y,big?48:26,color,{alt:white,spMin:80,spMax:big?340:230,gravity:90,szMin:2.8,szMax:big?7.2:5.8,lifeMin:0.26,lifeMax:big?0.72:0.5});
    emitRingWave(imp.x,imp.y,big?28:16,color,1,1,big?260:175,big?0.48:0.34);
   }
   if(hit&&!m.fired.has('buffs')){
    m.fired.add('buffs');
    for(const [id,v] of players){
     const future=after.get(id);
     if(future&&(future.a>v.x.a||future.h>v.x.h)&&!next.damage[id])emitColumn(v.p.x,v.p.y,'#8dffbd',12,-1);
    }
   }
  }
  if(!hit)return;
  const labels={break:'破盾',save:'鎖血',rewind:'回溯',venom:'劇毒',dodge:'閃避',ice:'冰凍',silence:'沉默',revive:'1-UP',reflect:'反射',banish:'放逐',execute:'處決'};
  const painted=new Set();
  for(const [kind,src,id] of m.fx){
   if(!labels[kind]||painted.has(id))continue;
   const v=get(id);
   if(!v)continue;
   painted.add(id);
   const hue=kind==='venom'?'#aaff42':kind==='break'||kind==='ice'?aqua:white;
   popLabel(m,v,labels[kind],localTime(m,id,impactAt)/590,hue,18,next.damage[id]?39:0)
  }
  for(const [id,v] of players){
   const n=next.damage[id],future=after.get(id);
   if(n)popLabel(m,v,'−'+n,localTime(m,id,impactAt)/602,v.x.d?gold:'#ff849b',n>=100?21:28);
   else if(future&&!painted.has(id)&&(future.a>v.x.a||future.h>v.x.h)){
    const label=future.a===v.x.a?'+'+(future.h-v.x.h):`+${future.a-v.x.a}/+${Math.max(0,future.h-v.x.h)}`;
    popLabel(m,v,label,impactAt/550,'#8dffbd',16)
   }
  }
  if(m.crit||m.combo||m.has('stomp')||m.has('sweep')){
   const word=m.crit?'暴擊！':m.combo?'連擊！':m.has('stomp')?'踐踏！':'橫掃！';
   banner(m,word,(impactAt-85)/525,gold)
  }
 }
 function finale(m,t,age){
  if(m.ending&&s.fight.win===1&&!m.fired.has('confetti')){
   m.fired.add('confetti');
   emitConfetti(m.w,m.h,48);
  }else if(m.finisher&&m.actor&&m.target&&age>=0&&!m.fired.has('supernova')){
   m.fired.add('supernova');
   const p=xy(m.actor.p,m.target.p,.9);
   emitBurst(p.x,p.y,64,gold,{alt:white,spMin:130,spMax:410,gravity:25,drag:0.95,szMin:3,szMax:7.5,lifeMin:0.45,lifeMax:0.95,shapes:['spark','star','orb']});
  }
 }
 function inspectCard(x){
  if(!stage||!x||!stage.players.get(x.u)?.updated)return x;
  return stage.after.get(x.u)||{...x,h:0}
 }
 function logEnd(){
  return s.frame+1+Number(!!stage?.next&&stage.elapsed>=stage.impact)
 }
 function paintFrame(m,dt=0){
  const {ctx:g,elapsed,mat,reduced,actor,target}=m;
  const t=seg(elapsed,m.launch,m.impact),age=elapsed-m.impact;
  const emit=!reduced&&dt>0&&(elapsed-m.lastEmit>=16||m.lastEmit===0);
  if(emit)m.lastEmit=elapsed;
  g.clearRect(0,0,m.w,m.h);
  if(m.labels!==phase(m))updateCaption(m);
  moveCards(m,t,age,emit);
  if(!reduced){
   finale(m,t,age);
   stepParticles(dt);
  }
  if(m.opener&&elapsed<m.intro){
   const out=m.root.querySelector('.retire');
   if(out&&elapsed>=215)out.remove();
   else if(out){out.style.transform=`translateY(${-135*seg(elapsed,0,220)}%)`;out.style.opacity=1-seg(elapsed,0,210)}
   drawParticles(g);
   banner(m,'VS',(elapsed-300)/650,gold);return
  }
  if(m.ending){
   drawParticles(g);
   banner(m,['落敗','平手','勝利！'][s.fight.win+1],seg(elapsed,0,870),s.fight.win<0?rose:gold);return
  }
  if(m.dice.length)diceRoll(m,(elapsed-m.intro)/550);
  if(!m.windPlayed&&elapsed>0&&actor&&t>.32){
   m.windPlayed=true;beep(230,.11,680,'triangle')
  }
  if(!m.hitPlayed&&age>=0){
   m.hitPlayed=true;
   if(m.contact||m.casts.length){
    beep(m.finisher?235:155,m.finisher ? .25 : .145,40,'triangle');
    const pt=actor&&target?xy(actor.p,target.p,.88):{x:m.w/2,y:m.h/2};
    const kind=m.finisher?'finisher':m.has('venom')?'venom':m.has('ice')?'ice':'hit';
    const col=m.has('venom')?'#aeff38':m.has('ice')?'#7ddfff':m.has('break')?aqua:gold;
    diorama?.impact(kind,pt.x,pt.y,col);
   }
   if(m.has('break'))beep(1650,.19,550);
   if(m.isDodge)beep(710,.18,1140);
   if(m.finisher&&!reduced&&meta.sound&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(26)
  }
  if(age>=0&&m.contact&&!reduced){
   const shake=(m.finisher?5:2.8)*(1-seg(age,10,172));
   mat.style.transform=shake?`translate(${shake*Math.cos(age*.14)}px,${shake*Math.sin(age*.11)}px)`:''
  }
  effects(m,age,emit);
  drawParticles(g);
 }
 return {screen,sync,stopClock,reset,touch,remember,waiting,inspectCard,logEnd}

})();
