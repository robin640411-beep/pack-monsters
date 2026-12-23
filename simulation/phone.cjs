
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const base='http://127.0.0.1:8329';
 try{
 const errors=[];
 for(let [id,width,height] of [['phoneA',390,844],['phoneB',320,640]]){
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},extraHTTPHeaders:{'oai-authenticated-user-id':id}});
  p.setDefaultTimeout(4000);
  p.on('pageerror',err=>{errors.push(err);console.error(err)});p.on('response',r=>{if(r.status()>=400)console.error(r.url(),r.status())});
  const tap=async a=>p.locator('[data-act="'+a+'"]').first().tap();
  const shot=async name=>{await p.waitForTimeout(260);await p.screenshot({path:'/tmp/'+id+name+'.png',fullPage:true})};
  await p.goto(base);await tap('settings');await tap('pool');await p.locator('.pool table').waitFor();await shot('pool');await tap('close');
  await tap('start');await p.locator('.hero').first().tap();
  if(await p.evaluate(()=>s.hero===9)){await p.locator('.hand .unit').first().tap();await tap('use')}
  await tap('open');await p.locator('.pickGrid').waitFor();
  while(await p.evaluate(()=>s.selected.length<s.pack.k))await p.locator('.option:not(.on)').first().tap();
  await tap('accept');await shot('store');assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
  let response=p.waitForResponse(r=>r.url().endsWith('/api/match'));
  await tap('night');let body=await (await response).json();
  assert.equal(body.source,'human');assert.equal(body.total,100);
  await tap('pause');await shot('fight');await tap('skip');await shot('result');
  await p.reload();await tap('resume');await tap('replay');await tap('skip');
  assert.equal(await p.evaluate(()=>s.record.length),1);
  await tap('next');await p.context().setOffline(true);await tap('night');await tap('skip');
  assert.equal(await p.evaluate(()=>Object.keys(meta.pending).length),1);
  await p.context().setOffline(false);await p.waitForFunction(()=>Object.keys(meta.pending).length===0);
  console.log(id,body.source,body.opponent.name,'replay and reconnect passed');await p.close()
 }
 assert.equal(errors.length,0)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

