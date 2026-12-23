const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(3000);
 p.on('pageerror',e=>console.error('ERROR',e));p.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())});
 async function shot(name){await p.waitForTimeout(520);console.log(name,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,s?.phase]));await p.screenshot({path:'/tmp/mon-'+name+'.png',fullPage:true})}
 const tap=async a=>p.locator('[data-act="'+a+'"]').first().tap();
 try{
 await p.goto('http://127.0.0.1:8317/');await shot('home');
 await p.setViewportSize({width:1366,height:800});await shot('desk');await p.setViewportSize({width:390,height:844});
 await tap('start');await shot('hero');await p.locator('.hero').first().tap();await shot('pack');await tap('open');await shot('pick');
 await p.evaluate(()=>{s.selected=range(s.pack.k);render()});await tap('accept');await shot('shop');
 await tap('inspect:b0');await shot('inspect');await tap('close');
 await tap('night');await tap('pause');await shot('night');await tap('skip');await shot('result');await tap('next');await tap('book');await shot('book');await tap('close');
 await p.setViewportSize({width:360,height:667});await p.evaluate(()=>{s.day=10; s.gold=77;s.hand=[];for(let c of cards.slice(0,14))give(card(c.id),true);getSticker(sticker());getSticker(sticker());refresh();render()});await shot('small');
 await p.evaluate(()=>{s.phase='pack';s.pack=pack(2,3);openPack();render()});await shot('seven');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
