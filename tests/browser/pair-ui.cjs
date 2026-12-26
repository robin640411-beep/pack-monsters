const { chromium } = require('playwright')
const assert = require("node:assert/strict")
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const run=async (width,height)=>{
 const p=await b.newPage({viewport:{width,height},isMobile:width<800,hasTouch:true,serviceWorkers:'block',offline:true});
 p.setDefaultTimeout(12000)
 const errors=[];p.on('pageerror',e=>{console.log('ERROR',e);errors.push(e)})
 p.on('requestfailed',r=>errors.push(r.url().slice(0,80)))
 p.on('dialog',d=>d.accept())
 const tap=async s=>{await p.locator(s).first().tap()}
 const snap=async name=>{
  await p.waitForTimeout(140);
  const res=await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,document.querySelector('#app').dataset.screen,Array.from(document.images).filter(i=>!i.naturalWidth).map(i=>i.alt)]);
  console.log(name,width,res);
  if(process.env.SNAP_DIR) await p.screenshot({path:process.env.SNAP_DIR+'/pm52-'+width+'-'+name+'.png'});
  assert.equal(res[0],width);
  assert.deepEqual(res[3],[]);
 };
 const save=()=>p.evaluate(()=>Game.loadRun())
 try{
 await p.goto(require('node:url').pathToFileURL(process.argv[2] || '卡包怪物_v5.2_午夜巡遊.html').href);await p.waitForSelector('#btn-start-new')
 await tap('[data-mode=sandbox]');await p.selectOption('#sb-col','col_06');await p.fill('#sb-seed','PM-000011')
 await tap('.map-link');await snap('map');
 const rule=await p.locator('.district .boss-rule').first().innerText();await tap('.route-dialog button');
 await tap('#btn-start-new');await tap('#btn-tap-foil');await p.waitForSelector('[data-pick-idx]');await snap('twins');
 assert.equal(await p.locator('.pick-badge-top.twins').count(),2)
 await tap('[data-pick-idx="0"]');await snap('first');
 assert.equal(await p.locator('.pick-badge-top.pair').count(),1)
 await tap('[data-pick-idx="1"]');await snap('both');
 assert.equal(await p.locator('.pick-badge-top.pair').count(),2)
 assert.equal(await p.locator('#modal-root .boss-rule').innerText(),rule);
 await tap('#btn-confirm-picks');await p.waitForSelector('[data-pick-trait]');await snap('holo');
 assert.equal(await p.locator('[data-pick-trait]').count(),3);
 const prev=await save();
 await p.reload();await p.waitForSelector('[data-pick-trait]');assert.deepEqual((await save()).pendingHoloQueue,prev.pendingHoloQueue);
 assert.equal(await p.locator('#modal-root .boss-rule').innerText(),rule);
 await tap('[data-pick-trait]');await snap('prep');assert.ok((await save()).board.showcase[0].isHolo);
 await tap('#btn-start-shift');await tap('#pause-shift');await snap('shift');
 assert.equal(await p.locator('#app .boss-rule').innerText(),rule);
 await tap('#shift-slot-showcase-0');await tap('#shift-inspector-slot button');await tap('[data-speed="8"]');await tap('#pause-shift');
 await p.waitForSelector('[data-trinket]');await snap('receipt');
 await tap('[data-trinket]');await tap('#btn-next-stage'); await p.reload();await p.waitForSelector('#btn-start-shift');
 assert.equal((await save()).stageIndex,1);assert.equal(await p.locator('#app .boss-rule').innerText(),rule);
 await snap('next');
 if(width===390){
 await tap('[data-board-zone=showcase][data-board-col="0"]');await tap('[data-board-zone=stage][data-board-col="0"]');
 await tap('[data-order="1"]');const before=await save();await tap('#btn-start-shift');await p.waitForSelector('#retry-shop',{timeout:14000});
 await snap('retry');await tap('#retry-shop');
 const after=await save();assert.deepEqual(before.board,after.board);assert.equal(before.gold,after.gold);assert.equal(after.retried,true);
 }
 assert.deepEqual(errors,[]);console.log(width,'PASS')
 }catch(e){if(process.env.SNAP_DIR) await p.screenshot({path:process.env.SNAP_DIR+'/pm52-'+width+'-error.png'});throw e}finally{await p.close()}
 }
 try{for(const result of await Promise.allSettled([run(390,844),run(360,667),run(1366,860)]))if(result.status==='rejected'){console.error(result.reason);process.exitCode=1}}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
