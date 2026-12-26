const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=require('../../data/events_and_modifiers.json');
const byId=Object.fromEntries(source.bossShopBlinds.map(b=>[b.id,b]));
const results=[],errors=[];
function extract(nodes) {
  return nodes.map(n=>{
    const head=n.querySelector('.boss-head b').innerText;
    const b=n.querySelector('.boss-rule');
    const rect=b.getBoundingClientRect();
    return {stage:head.match(/\d+-\d+/)[0],head,name:n.querySelector('.boss-head strong').innerText,rule:b.innerText,
      inViewport:rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight&&rect.width>0&&rect.height>0,
      visible:document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===b,
      overflow:b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1,
      goals:n.querySelector('.boss-goal')?.innerText};
  });
}
function expectTicket(ticket, expected, message, checkVisible=true) {
  assert.ok(ticket,'Missing '+message);
  assert.equal(ticket.rule,expected.rule,message);
  assert.equal(ticket.name,expected.name,message);
  if(checkVisible) {
    assert.ok(ticket.inViewport,message+' offscreen '+JSON.stringify(ticket));
    assert.ok(ticket.visible,message+' covered '+JSON.stringify(ticket));
    assert.ok(!ticket.overflow,message+' cut off '+JSON.stringify(ticket));
  }
}
async function verify(b,stake) {
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',offline:true});
  const p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('dialog',d=>d.accept());
  const tap=async sel=>p.locator(sel).first().tap();
  const tickets=async sel=>p.locator(sel+' .boss-ticket').evaluateAll(extract);
  const snap=async name=>process.env.SNAP_DIR && p.screenshot({path:process.env.SNAP_DIR+'/pm52-tour-'+stake+'-'+name+'.png',fullPage:true});
  try {
    await p.goto(require('node:url').pathToFileURL(process.argv[2] || '卡包怪物_v5.2_午夜巡遊.html').href);
    await p.waitForSelector('#btn-start-new');
    const data=await p.evaluate(stake=>{
      const meta=Game.loadMeta();meta.muted=true;Game.saveMeta(meta);
      const run=Game.createRunDraft(stake===1?'standard':'stakes',{seedStr:'tour',stakeLevel:stake});
      Game.selectCollectorAndStart(run,run.collectorOptions[0]);
      Game.popActivePack(run);
      run.activePackModal.selectedIndices=Array.from({length:run.activePackModal.pickCount},(_,i)=>i);
      if(!Game.confirmPackPicks(run,meta).ok || run.phase!=='prep')throw Error('starter');
      return {bosses:run.anteBossBlinds,seed:run.seedInt};
    },stake);
    const expected={};
    for (const s of source.stages) {
      let ids=[];
      if(s.hasBossBlind) ids=data.bosses[s.ante];
      if(stake>=5&&s.shopSize==='medium'){
        const pool=source.bossShopBlinds.filter(b=>b.minAnte===1);
        ids=[pool[(data.seed+(s.ante-1)*3+1)%pool.length].id];
      }
      if(ids.length) expected[s.stageId]={name:ids.map(id=>byId[id].name).join(' ＋ '),rule:ids.map(id=>byId[id].effect).join(' ')};
    }
    let initialMap;
    for(let i=0;i<18;i++) {
      const stage=source.stages[i], id=stage.stageId;
      const bossId=stage.ante+'-3';
      if(i)await p.evaluate(i=>{
        const run=Game.loadRun();
        if(run.stageIndex!==i-1 || run.phase!=='prep')throw Error('bad save '+run.stageIndex);
        Game.advanceToNextStagePrep(run);
        Game.saveRun(run);
      },i);
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForSelector('#app[data-screen=prep] .boss-rule');
      const prep=await tickets('#app .boss-panel');
      expectTicket(prep.find(t=>t.stage===bossId),expected[bossId],'prep '+id);
      if(expected[id])expectTicket(prep.find(t=>t.stage===id),expected[id],'current '+id);
      assert.equal(prep.length,id!==bossId&&expected[id]?2:1);
      if(i===0||i===16||i===17)await snap('prep-'+id);
      await tap('#app .boss-panel');
      await p.waitForSelector('.route-dialog[open]');
      const map=await tickets('.route-dialog');
      assert.equal(map.length,Object.keys(expected).length);
      for(const [sid,details] of Object.entries(expected))expectTicket(map.find(t=>t.stage===sid),details,'map '+id+' '+sid,false);
      initialMap??=map;
      if(i===17)await snap('map-'+id);
      await tap('.route-dialog button');
      await p.waitForSelector('.route-dialog',{state:'detached'});
      let live;
      if(expected[id]){
        await tap('#btn-start-shift');
        await tap('#pause-shift');
        await p.waitForSelector('#app[data-screen=shift].paused');
        const current=await tickets('#app .boss-panel');
        assert.equal(current.length,1);
        live=current[0];
        assert.equal(live.stage,id);
        assert.ok(live.head.includes('生效中'));
        expectTicket(live,initialMap.find(t=>t.stage===id),'live '+id);
        if(i===2||i===8||i===17)await snap('live-'+id);
      }
      results.push({stake,id,prep,live});
      console.log(stake,id,'✓',prep.map(b=>b.name).join('/'),live?'✓ live':'');
    }
  }catch(e){await snap('failure');throw e}finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const outcomes=await Promise.allSettled([verify(browser,1),verify(browser,8)]);
    for(const outcome of outcomes){ if(outcome.status==='rejected'){console.log(outcome.reason);process.exitCode=1} }
    console.log({prep:results.length,live:results.filter(r=>r.live).length,errors});
    if(process.env.SNAP_DIR) fs.writeFileSync(process.env.SNAP_DIR+'/pm52-tour-results.json',JSON.stringify({results,errors},null,2));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
