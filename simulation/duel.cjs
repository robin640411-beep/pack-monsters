
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  for(const [width,height,reducedMotion] of [[390,844,'no-preference'],[320,568,'reduce']]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},reducedMotion});
   p.on('pageerror',e=>errors.push(e.message));
   // Advance the same clock as the UI. No real matchmaking requests or wall-clock sleeps.
   await p.addInitScript(()=>{
    let id=0,t=100;
    const q=new Map();
    window.requestAnimationFrame=f=>{q.set(++id,f);return id};
    window.cancelAnimationFrame=i=>q.delete(i);
    window.advance=n=>{for(let i=0;i<n;i++){const batch=[...q.values()];q.clear();t+=40;batch.forEach(f=>f(t))}};
   });
   await p.goto(process.env.PM_URL||pathToFileURL('public/index.html').href);
   const result=await p.evaluate(()=>{
    const check=(val,msg)=>{if(!val)throw Error(msg)};
    const status=()=>[s.frame,$('.burstLayer').toDataURL(),...Array.from(document.querySelectorAll('.mat .unit'),el=>el.style.cssText)].join('/');
    const tap=a=>document.querySelector(`[data-act="${a}"]`).click();
    home=false;meta.sound=false;meta.speed=1;
    let events=new Set(),total=0;
    for(let k=0;k<18;k++){
     newRun(3,'duel'+k);choose(k%12+1);s.day=1+k%15;s.pack=null;
     const build=(offset)=>range(5).map(i=>{
      const x=card(cards[(k*10+i+offset)%cards.length].id);
      x.st=sample(stickers,2).map(o=>o.id);return x
     });
     s.board=build(0);
     openArena({name:'動畫測試',hero:2,units:build(5)},'沙盒');
     for(const f of s.fight.frames){
      for(const e of f.fx)events.add(e[0]);
      if(!k)delete f.fx // Stored replay from the previous version.
     }
     render();
     if(!k){
      tap('pause');advance(25);
      check(document.querySelectorAll('.mat .unit').length===10,'Missing cards');
      check(document.querySelector('.ctrl').getBoundingClientRect().bottom<=innerHeight,'Controls overflow');
      check(document.body.scrollWidth<=innerWidth,'Horizontal overflow');
      tap('pause');
      for(let i=0;i<60&&s.frame===0;i++)advance(1);
      advance(5);
      check(s.frame===1,'Expected a strike');
      const saved=status();tap('pause');advance(70);tap('speed');advance(10);
      check(status()===saved,'Pause or speed reset a strike');
      tap('pause');advance(4);
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){
       check(status()===saved,'Unexpected motion during preparation');
       advance(4);
       check(Duel.logEnd()===3,'Expected impact after resume')
      }else check(status()!==saved,'Resume failed');
      tap('log');const dialogState=status();advance(40);check(dialogState===status(),'Log did not pause');tap('close');
      document.querySelector('.mat .unit').click();advance(40);check(paused&&dialog==='inspector','Card details');tap('close');tap('pause')
     }
     advance(4000);check(s.phase==='result'&&s.record.length===1,'Completion '+k);total+=s.fight.strikes;
     if(!k){tap('replay');advance(6);tap('skip');check(s.record.length===1&&s.phase==='result','Duplicate result')}
    }
    return {total,events:[...events].sort()}
   });
   console.log({width,reducedMotion,...result});
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()

