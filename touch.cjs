const {chromium}=require('playwright'),assert=require('assert');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:375,height:720},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(3000);let errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 const tap=async a=>p.locator('[data-act="'+a+'"]').first().tap(),el=async q=>p.locator(q).first().tap(),get=()=>p.evaluate(()=>s),shot=async n=>p.screenshot({path:'/tmp/mon-'+n+'.png'});
 try{
 await p.goto(process.env.PM_URL||'http://127.0.0.1:8317/');
 await tap('help');await tap('train');await tap('open');await tap('pick:0');await tap('accept');await tap('night');await tap('skip');await tap('next');await tap('lesson');await el('[data-act^="stamp:"]');await shot('train');await tap('graduate');await tap('home');await tap('restart');await tap('abandon');await tap('mode:3');await tap('start');
 await p.fill('#seed','MIDNIGHT-5');await p.fill('#cash','50');await p.locator('input[value="6"]').check();await p.locator('input[type=checkbox][value="10"]').check();await tap('custom');await el('.hero');
 await tap('settings');await tap('fast');await tap('close')
 let day=0,opened=0;
 async function pick(){
 let a=await get();if(a.phase==='pack'){await tap('open');await p.waitForTimeout(330);a=await get()}
 if(a.phase==='pick'){
 for(let i=a.selected.length;i<a.pack.k;i++)await tap('pick:'+i);
 if(!opened){let before=await get();await p.reload();await tap('resume');assert.deepStrictEqual(before,await get())}
 opened++;await tap('accept');while((await get()).evo.length)await el('[data-act^="stamp:"]')
 }}
 await pick();
 while(day++<15){
 let a=await get();
 if(day===1){
 if(!a.board.some(Boolean)){let i=a.hand.findIndex(x=>x.kind==='pack');await tap('inspect:h'+i);await tap('use');await pick()}
 a=await get();let i=a.hand.findIndex(x=>x.kind==='ticket');
 await tap('inspect:h'+i);await tap('use');await tap('inspect:b0');await el('[data-act^="stamp:"]');assert((await get()).board[0].holo)
 }
 for(let j=0;j<2;j++){
 let k=await p.evaluate(()=>s.shop.findIndex(p=>p&&p.m!==5&&price(p)<=s.gold));if(k<0)break;
 await tap('buy:'+k);await pick()
 }
 if(day===2){await tap('refresh');await tap('inspect:b0');await tap('move');await tap('inspect:b4')}
 await tap('night');await tap('skip');a=await get();console.log(day,a.phase,a.wins,a.honor);
 if(day===1){await tap('replay');await p.reload();await tap('resume');await tap('skip');let after=await get();assert.deepStrictEqual(a.record,after.record);assert.equal(after.honor,a.honor)}
 if(a.over){await tap('poster');await p.waitForTimeout(300);await shot('poster');await tap('close');await tap('end');break}
 await tap('next')
 }
 assert(day<=11);await tap('history');await shot('history');await tap('close');await tap('modes');await tap('mode:2');await tap('start');assert((await get()).mods.length===1);
 console.log({opened,day,errors});assert(!errors.length)
 }catch(e){await shot('error');console.log(await p.locator('body').innerText());throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
