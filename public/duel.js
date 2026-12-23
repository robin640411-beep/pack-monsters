"use strict";
// One clock for the cards, particles, captions and audio. Rendering never consumes the game's RNG.
const Duel=(()=>{

 const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x)),mix=(a,b,p)=>a+(b-a)*p,seg=(x,a,b)=>clamp((x-a)/(b-a)),ease=t=>1-(1-t)**3;
 const TAU=2*Math.PI,rose='#ff557c',aqua='#51f4ff',gold='#ffe344',ink='#11091e',white='#fffbed';
 const paint={dragon:'#ff9324',goo:'#aeff45',clockwork:'#55faff',arcade:'#3bfcff',dicefolk:'#ff76ed',spirit:'#cf8fff',sweet:'#ff96c2',dino:'#a5ff74',neutral:gold};
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let stage=null,raf=0,heldCard=false,carry=null,t0=0;
 function stopClock(){cancelAnimationFrame(raf);raf=0;t0=0}
 function reset(){stopClock();stage=null;carry=null;heldCard=false}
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
  return `<div class="stage fight">${hud()}${teamBar(1)}
   <div class="mat">
    <div class="felt"><div class="arenaLogo">${mark()}</div></div>
    ${row(1)}
    <div class="space"></div>
    ${row(0)}
    <canvas class="burstLayer" aria-hidden="true"></canvas>
   </div>
   ${teamBar(0)}
   <div class="ticker"><div class="actionName"></div><div class="detailLine"></div><div class="meter"><i style="width:${100*(s.frame+1)/frames.length}%"></i></div></div>
   <div class="ctrl"><button data-act="pause"></button><button data-act="speed"></button>${btn('log',ic('ScrollText',18)+'紀錄')}${btn('skip',ic('SkipForward',18)+(s.frame===frames.length-1?'結算':'跳過'))}</div>
   </div>`
 }
 function makeStage(){
  const root=$('.fight'),mat=root.querySelector('.mat'),canvas=mat.querySelector('canvas'),ctx=canvas.getContext('2d');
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
  // Counterattacks land after the original collision. Use their arrival time for recoil, HP and labels.
  const post=new Set(),hitIndex=fx.findIndex(e=>e[0]==='impact'||e[0]==='dodge');
  if(hitIndex>=0&&!reduced)for(const [kind,,dst] of fx.slice(hitIndex+1)){
   if(kind==='shot'&&dst!==actor?.x.u&&dst!==target?.x.u)post.add(dst)
  }
  const beforePos=carry;carry=null;
  if(opener&&beforePos?.market&&!reduced&&performance.now()-beforePos.at<150){
   const out=beforePos.market;out.classList.add('retire');out.inert=true;root.append(out)
  }
  const scene={root,mat,canvas,ctx,index,now,next,post,hitIndex,players,after,actor,target,fx,ev,has,opener,attack,contact,isDodge,late,finisher,ending,combo,crit,dice,casts,reduced,flow,
   intro,launch,impact,freeze,duration,elapsed:0,beforePos,hitPlayed:false,windPlayed:false,labels:false};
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
  const detail=start?'雙方就位':ending?`共 ${s.fight.strikes} 次碰撞`:m.elapsed<m.impact?(m.dice.length&&m.elapsed<m.launch?'幸運擲骰':has('snipe')?'鎖定後排':m.combo?'連續出擊':m.finisher?'決勝一擊':m.flow?'自動加速':actor?'鎖定目標':'結算開場能力'):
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
  paintFrame(stage);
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
  m.elapsed+=Math.min(55,t0?Math.max(0,t-t0):0)*rate;t0=t;
  if(m.elapsed>=m.duration){
   if(m.ending){ghostReplay=false;finish();beep(430,.28,s.fight.win>0?1190:145)}
   else s.frame++;
   render();return
  }
  if(elapsed<m.impact&&m.elapsed>=m.impact)m.elapsed=m.impact;
  paintFrame(m);raf=requestAnimationFrame(tick)
 }
 function touch(v){
  if(!stage||heldCard===v)return;heldCard=v;
  if(v)stopClock();else sync()
 }
 document.addEventListener('visibilitychange',()=>{if(stage){heldCard=false;sync()}});
 window.addEventListener('resize',()=>{if(stage){layout(stage);paintFrame(stage)}});


 function pos(g,p,a=0,z=1){g.translate(p.x,p.y);if(a)g.rotate(a);if(z!==1)g.scale(z,z)}
 function xy(a,b,t){return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}}
 function poly(g,points,fill,stroke=null,width=2){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();
  if(stroke){g.lineJoin='round';g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  g.fillStyle=fill;g.fill()
 }
 function ring(g,r,c,w=2,from=0,to=TAU){
  g.beginPath();g.arc(0,0,Math.max(.1,r),from,to);
  g.lineWidth=w;g.strokeStyle=c;g.stroke()
 }
 function text(g,txt,size,c=white,stroke=ink,width=4){
  g.font=`1000 ${size}px "Arial Black", "PingFang TC", system-ui, sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.lineJoin='round';g.strokeStyle=stroke;g.lineWidth=width;g.strokeText(txt,0,0);g.fillStyle=c;g.fillText(txt,0,0)
 }
 function flare(g,p,r,c,alpha){
  g.save();pos(g,p);g.globalAlpha*=clamp(alpha);const grad=g.createRadialGradient(0,0,0,0,0,r);
  grad.addColorStop(0,white);grad.addColorStop(.3,c);grad.addColorStop(1,c+'00');
  g.fillStyle=grad;g.fillRect(-r,-r,2*r,2*r);g.restore()
 }
 function starburst(g,p,R,t,c,big=false){
  if(t<0||t>1)return;
  g.save();pos(g,p,t*.5);g.globalAlpha*=1-t*t;
  const r=R*(.25+.95*ease(t));
  ring(g,r,c,4*(1-t));ring(g,r*.82,white,1.7*(1-t));
  if(t<.64){
   const points=range(24).map(i=>{
    const rad=(i%2?.18:i%4?.65:1)*R*(.5+.6*Math.sin(t*5));
    return [Math.cos(i*TAU/24)*rad,Math.sin(i*TAU/24)*rad]
   });
   poly(g,points,c,ink,3);g.scale(.68,.68);poly(g,points,white);g.scale(1/.68,1/.68)
  }
  for(let i=0;i<(big?22:12);i++){
   const a=i*2.399,d=R*(.45+(i*7%10)/10)*ease(t);
   g.save();g.rotate(a);g.translate(d,0);
   poly(g,[[0,-2],[R*.32*(1-t),0],[0,2],[-r*.11,0]],i%3?c:white,ink,1);g.restore()
  }
  g.restore()
 }
 function shards(g,p,t,c,glass){
  if(t<0||t>1)return;
  g.save();pos(g,p);g.globalAlpha*=1-t*t;
  for(let i=0;i<13;i++){
   const a=i*2.4,L=(26+(i*29%48))*ease(t);
   g.save();g.translate(Math.cos(a)*L,Math.sin(a)*L+t*t*51-16*t);g.rotate(a+t*(i%2?6:-6));
   const size=(1-.6*t)*(glass?1:1.25);g.scale(size,size);
   poly(g,[[0,-10],[5,1],[-2,7],[-5,4]],i%3?c:white,glass?white:ink,1.3);
   g.restore()
  }g.restore()
 }
 function streak(g,a,b,c,w){
  const L=Math.hypot(b.x-a.x,b.y-a.y);
  if(L<8)return;
  g.save();pos(g,a,Math.atan2(b.y-a.y,b.x-a.x));
  const grad=g.createLinearGradient(0,0,L,0);grad.addColorStop(0,c+'00');grad.addColorStop(1,c);
  for(let i=-3;i<=3;i++){
   const y=i*w*.145;
   poly(g,[[L*(i*i%3)*.18,y*1.25],[L,y-w*.065],[L,y+w*.065]],grad)
  }
  g.restore()
 }
 function missile(g,a,b,t,c){
  if(t<0||t>1)return;
  const at=k=>{const p=xy(a,b,k);p.x+=Math.sin(k*Math.PI)*(a.x>b.x?22:-22);return p};
  const p=at(t);streak(g,at(Math.max(0,t-.43)),p,c,20);
  flare(g,p,22,c,.95);g.save();pos(g,p,Math.atan2(b.y-a.y,b.x-a.x));
  poly(g,[[12,0],[-1,6],[-15,0],[-1,-6]],white,c,3);g.restore()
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
  let g=m.ctx,k=seg(t,0,.25),y=seg(t,.8,1);
  g.save();pos(g,{x:m.w/2,y:m.h/2},-.085,m.reduced?1:(.6+.4*ease(k)+.15*Math.sin(k*Math.PI)));
  g.globalAlpha*=seg(t,0,.12)*(1-y);
  const w=txt==='VS'?54:78;
  for(const s of [-1,1]){
   g.save();g.scale(s,1);
   const l=(m.w*.5-w)*(m.reduced?1:ease(k));
   poly(g,[[w-25,15],[w+4,-15],[w+6,-8],[w+l,-13],[w+23,1],[w+l*.84,6]],s<0?aqua:rose,ink,3);g.restore()
  }
  poly(g,[[-w-6,19],[-w+8,-22],[w+9,-19],[w-8,22]],ink,white,2.5);
  g.transform(1,0,-.14,1,0,0);text(g,txt,txt==='VS'?46:28,c,ink,6);g.restore()
 }
 function lockOn(m,t){
  let {ctx:g,actor:a,target:b,has}=m;
  const c=has('snipe')?'#ff404e':a.x.d?rose:aqua;
  g.save();g.globalAlpha=seg(t,0,.2)*(1-seg(t,.6,.92));
  const from=a.live,to=b.p,theta=Math.atan2(to.y-from.y,to.x-from.x);
  const len=Math.hypot(to.x-from.x,to.y-from.y);
  g.save();pos(g,from,theta);
  g.strokeStyle=c;g.lineWidth=has('snipe')?2:1.5;
  if(!has('snipe'))g.setLineDash([7,7]);
  g.lineDashOffset=-t*44;g.beginPath();g.moveTo(m.size*.73,0);g.lineTo(len-22,0);g.stroke();g.setLineDash([]);
  for(let i=0;i<2;i++){
   g.translate(i?13:m.size*.78+t*18,0);
   poly(g,[[0,-11],[11,0],[0,11],[-5,11],[4,0],[-5,-11]],gold,ink,3)
  }
  g.restore();pos(g,to,has('snipe')?0:TAU*.22*t);
  const R=m.size*(.43+.35*(1-ease(t)));
  for(let i=0;i<4;i++){
   g.rotate(TAU/4);ring(g,R,ink,6,.2,.95);ring(g,R,c,3,.2,.95);
   g.fillStyle=white;g.fillRect(R-8,-1,16,2)
  }
  if(has('snipe'))ring(g,6,c,2);
  g.restore()
 }


 function localTime(m,id,elapsed){
  return m.post.has(id)?(elapsed-220)*1.48:elapsed
 }
 function moveCards(m,t,age){
  const {actor:a,target:b,players,after,ctx:g,finisher,freeze}=m;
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
    if(t>.48&&t<=1&&age<freeze+75){
     const from=xy(p,b.p,Math.max(0,reach-.58)),to=xy(p,b.p,Math.max(.01,reach*.8));
     g.save();g.globalAlpha=.64*(1-seg(age,0,freeze+75));
     streak(g,from,to,m.combo?gold:x.d?rose:aqua,p.w*.86);
     if(m.combo)for(let i=1;i<=2;i++){
      const q=xy(p,b.p,reach-.15*i);
      g.fillStyle='#fff29b36';g.strokeStyle=gold;g.lineWidth=1.7;
      g.fillRect(q.x-p.w/2,q.y-p.h/2,p.w,p.h);g.strokeRect(q.x-p.w/2,q.y-p.h/2,p.w,p.h)
     }g.restore()
    }
   }
   if(v===b&&m.isDodge&&!m.reduced){
    const slide=Math.sin(seg(m.elapsed,m.impact-180,m.impact+380)*Math.PI);
    dx=(p.x<m.w/2?1:-1)*p.w*.78*slide;angle=slide*17;alpha=1-slide*.54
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
    m.mat.append(e);m.incoming.set(id,e)
   }
   const el=m.incoming.get(id);
   Object.assign(el.style,{width:p.w+'px',left:p.x-p.w/2+'px',top:p.y-p.h/2+'px',opacity:Math.min(1,3*q),transform:`scale(${ease(q)+.16*Math.sin(q*Math.PI)}) rotate(${(1-q)*16}deg)`});
   flare(g,p,p.w*.75,'#6fffdc',1-q)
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
 function effects(m,age){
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
     if(src!==dst)missile(g,from.p,v.p,travel,c);
     if(travel>1&&travel<2)starburst(g,v.p,m.size*.55,travel-1,c)
    }
    if(!hit||!v)continue;
    const p=v.live,q=localTime(m,dst,impactAt)/475;
    if(q<0)continue;
    if(kind==='break')shards(g,p,q,aqua,true);
    if(kind==='banish'){g.save();pos(g,p);ring(g,m.size*(1-clamp(q)),'#dd86ff',5);g.restore()}
    if(kind==='revive'||kind==='rewind'||kind==='save')flare(g,p,m.size,gold,Math.sin(q*Math.PI));
    if(kind==='death'&&q>.28)shards(g,p,(q-.28)*1.1,'#ff9f52',false);
    if(kind==='stomp'&&q<1){
     g.save();pos(g,p);g.scale(1,.42);g.globalAlpha=1-q;
     ring(g,ease(q)*m.w*.8,'#ffa03a',7);ring(g,ease(q)*m.w*.67,white,2);g.restore()
    }
    if(kind==='sweep'&&from&&q<.9){
     const origin=from.p;
     g.save();g.globalAlpha=1-q;
     const x1=mix(origin.x,v.p.x,ease(q)),y1=origin.y;
     g.beginPath();g.moveTo(origin.x,y1+17);g.quadraticCurveTo(x1,y1+26,x1,y1-36);
     g.quadraticCurveTo(x1-20*Math.sign(x1-origin.x),y1+9,origin.x,y1+17);
     g.fillStyle=white;g.strokeStyle='#ff6933';g.lineWidth=4;g.stroke();g.fill();g.restore()
    }
    if(kind==='venom'||kind==='ice'){
     g.save();pos(g,p);g.globalAlpha=1-clamp(q);
     for(let j=0;j<8;j++){
      g.rotate(TAU/8);g.save();g.translate(m.size*(.2+.54*ease(clamp(q))),0);
      if(kind==='venom'){g.fillStyle='#92ff42';g.beginPath();g.arc(0,0,j%2?4:8,0,TAU);g.fill();ring(g,j%2?4:8,'#491474',2)}
      else poly(g,[[18,0],[-1,-7],[-11,1],[0,7]],aqua,white,2);
      g.restore()
     }g.restore()
    }
    if(kind==='leech'&&from)missile(g,from.p,p,q,'#ff4674')
   }
   if(hit&&a&&b&&m.contact){
    const impact=xy(a.p,b.p,.923);
    if(age<freeze+150)flare(g,impact,m.size*1.3,color,.75*(1-seg(age,freeze,freeze+150)));
    starburst(g,impact,m.size*(finisher?1.25:.89),.09+impactAt/340,color,finisher||m.crit)
   }
  }
  if(!hit)return;
  const labels={break:'破盾',save:'鎖血',rewind:'回溯',venom:'劇毒',dodge:'閃避',ice:'冰凍',silence:'沉默',revive:'1-UP',reflect:'反射',banish:'放逐',execute:'處決'};
  const painted=new Set();
  for(const [kind,src,id,n] of m.fx){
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
  const g=m.ctx;
  if(m.ending&&s.fight.win===1){
   const q=seg(m.elapsed,0,650);
   g.save();g.globalAlpha=1-seg(q,.78,1);
   for(let i=0;i<44;i++){
    const x=(i*73.33%m.w)+Math.sin(i*3+q*5)*19;
    const y=m.h*(q*(.8+i%7*.085)-(i%11)*.07);
    g.save();pos(g,{x,y},i+q*7);
    g.fillStyle=[gold,aqua,rose,white][i%4];g.fillRect(-3,-6,7*Math.cos(i+q*10),11);g.restore()
   }
   g.restore()
  }else if(m.finisher&&m.actor&&m.target&&t>.37&&age<m.freeze+265){
   const p=xy(m.actor.p,m.target.p,.923),r=Math.hypot(m.w,m.h);
   g.save();pos(g,p);
   g.globalAlpha=.7*seg(t,.37,.95)*(1-seg(age,m.freeze,m.freeze+265));
   for(let i=0;i<48;i++){
    g.rotate(TAU/48);
    const x=m.size*.92+(i*57%112)+140*(1-t)+Math.max(0,age-m.freeze)*1.7;
    const width=i%3?3:12;
    poly(g,[[x,0],[r,-width],[r,width]],i%4?white:gold)
   }
   g.restore()
  }
 }
 function inspectCard(x){
  if(!stage||!x||!stage.players.get(x.u)?.updated)return x;
  return stage.after.get(x.u)||{...x,h:0}
 }
 function logEnd(){
  return s.frame+1+Number(!!stage?.next&&stage.elapsed>=stage.impact)
 }
 function paintFrame(m){
  const {ctx:g,elapsed,mat,reduced,actor,target}=m;
  const t=seg(elapsed,m.launch,m.impact),age=elapsed-m.impact;
  g.clearRect(0,0,m.w,m.h);
  if(m.labels!==phase(m))updateCaption(m);
  moveCards(m,t,age);
  if(!reduced)finale(m,t,age);
  if(m.opener&&elapsed<m.intro){
   const out=m.root.querySelector('.retire');
   if(out&&elapsed>=215)out.remove();
   else if(out){out.style.transform=`translateY(${-135*seg(elapsed,0,220)}%)`;out.style.opacity=1-seg(elapsed,0,210)}
   banner(m,'VS',(elapsed-300)/650,gold);return
  }
  if(m.ending){
   banner(m,['落敗','平手','勝利！'][s.fight.win+1],seg(elapsed,0,870),s.fight.win<0?rose:gold);return
  }
  if(!reduced&&actor&&target&&t>0&&t<1)lockOn(m,t);
  if(m.dice.length)diceRoll(m,(elapsed-m.intro)/550);
  if(!m.windPlayed&&elapsed>0&&actor&&t>.32){
   m.windPlayed=true;beep(230,.11,680,'triangle')
  }
  if(!m.hitPlayed&&age>=0){
   m.hitPlayed=true;
   if(m.contact||m.casts.length)beep(m.finisher?235:155,m.finisher ? .25 : .145,40,'triangle');
   if(m.has('break'))beep(1650,.19,550);
   if(m.isDodge)beep(710,.18,1140);
   if(m.finisher&&!reduced&&meta.sound&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(26)
  }
  if(age>=0&&m.contact&&!reduced){
   const shake=(m.finisher?5:2.8)*(1-seg(age,10,172));
   mat.style.transform=shake?`translate(${shake*Math.cos(age*.14)}px,${shake*Math.sin(age*.11)}px)`:''
  }
  effects(m,age)
 }
 return {screen,sync,stopClock,reset,touch,remember,waiting,inspectCard,logEnd}

})();
