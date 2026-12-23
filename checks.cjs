const assert=require('node:assert/strict'),fs=require('fs')
global.window={addEventListener(){}};eval(['db','game','battle','ai','roster','cloud','ui'].map(f=>fs.readFileSync('public/'+f+'.js','utf8').replace(/^render\(\)$/m,'').replace(/document.addEventListener/g,'(()=>{})')).join('\n').replace('q=>document.querySelector(q)','q=>null')+'\n('+checks.toString()+')()')
function checks(){
 for(let i=0;i<170;i++){
 let c=cards[i];assert(fs.statSync('public/art/'+c.id+'.webp').size>1000);
 newRun(0,i);choose(1);s.phase='shop';
 for(let j=0;j<3;j++){let x=card(c.id);x.st=['stk_01','stk_02'];buff(x,2);give(x,true)}
 merge();let x=team()[0];assert.equal(x.a,c.holoBaseAtk+6);assert.equal(x.h,c.holoBaseHp+6);assert.equal(x.st.length,3);
 let a=s.evo[0].opts.map(t=>T[t].sourceFaction);assert.equal(new Set(a).size,3);assert(!a.includes(c.faction));stamp(s.evo[0].opts[0])
 }
 newRun(0,1);choose(1);s.phase='shop';meta.player='USER001';let code=ghostCode();assert.equal(code,'');
 s.board[2]=card('goo_01');code=ghostCode();assert.throws(()=>readGhost(code));meta.player='USER002';let gh=readGhost(code);assert.equal(gh.units[2].id,'goo_01');meta.ghosts={test:gh};s.mode=3;night();assert.equal(s.fight.ghost.player,'USER001');meta.ghosts={};
 for(let i=0;i<400;i++){newRun(0,i);choose(1);s.day=2;morning();s.pack=pack(2,1);s.phase='pack';openPack();assert(s.pack.cards.some(x=>tier(x)===2));assert.equal(reroll(),0);refresh();assert.equal(reroll(),1);refresh();assert.equal(reroll(),2)}
 for(let [results,outcome] of [['0000000',0],['1111111111',10],['000000111111111',9]]){
 newRun(0,1);choose(2);for(let v of results){s.phase='battle';s.fight={win:v==='0'?-1:1};finish();if(!s.over)tomorrow()}assert(s.over);assert.equal(s.wins,outcome);assert.equal(s.day,results.length)}
 console.log('170 evolution cases, 400 day-2 packs, 3 endpoints and ghost exchange passed')
}
